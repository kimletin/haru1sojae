import { NextRequest, NextResponse } from 'next/server';
import { MASTER_LABEL_PLUS_PCT } from '@/data/expDoping';

const TIMEOUT_MS = 8000;

function fetchWithTimeout(url: string, options: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

export interface SkillBonusEntry { name: string; pct: number; icon: string | null; }

export interface SkillBuffResult {
  monsterParkBonus: number;
  epicDungeonBonus: number;
  monsterParkBonuses: SkillBonusEntry[];
  epicDungeonBonuses: SkillBonusEntry[];
  treasureBonus: number;
  treasureBonuses: SkillBonusEntry[];
  /** 사냥 중 상시로 붙는 경험치 n% 증가 합계(버닝 스킬 20% 포함) — 추가 경험치 획득량 모달의 '보약' 칸을 채운다 */
  huntExpBonus: number;
  huntExpBonuses: SkillBonusEntry[];
  /** 링크 스킬 '엘프의 축복'의 경험치 획득량 % — 모달의 '메르 링크' 칸 */
  linkExpBonus: number;
  /** 위 값을 읽어 온 엘프의 축복 레벨 (0 = 없음) */
  linkExpLevel: number;
  /** 홀리 심볼 계열의 경험치 획득량 % — 모달의 '홀리 심볼' 칸 */
  holySymbolBonus: number;
  /** 솔 야누스의 경험치 획득량 % — 모달의 '솔 야누스' 칸 */
  solJanusBonus: number;
  /** 마스터라벨 성장 플러스 % — 모달의 '성장 플러스' 칸 */
  masterLabelExpBonus: number;
}

/** 스킬에서 경험치를 읽을 때 쓰는 문구 — 「경험치 획득량 n% 증가」 */
const SKILL_EXP_PCT = /경험치 획득량\s*(\d+(?:\.\d+)?)\s*%\s*증가/;
/** 「획득 경험치 n% 증가」 (HUNT_EXP_PCT의 비전역판 — match로 쓰려면 /g가 없어야 한다) */
const SKILL_HUNT_EXP_PCT = /획득 경험치\s*(\d+(?:\.\d+)?)\s*%\s*증가/;

/** 효과 문자열에서 경험치 %를 꺼낸다. 없으면 null.
 *
 *  문구가 스킬마다 제각각이라(「경험치 획득량 n%」·「획득 경험치 n%」·「경험치 획득량이 n%」)
 *  좁은 것부터 차례로 시도하고, 마지막엔 '경험치' 뒤 같은 절의 첫 %를 집는다.
 *  ⚠️ 쉼표를 넘지 않는 EXP_PCT_AFTER를 보루로 쓰는 이유 — 「… 경험치 획득량 50% 증가,
 *     아이템 획득량 20% 증가」에서 아이템 쪽 20%를 물면 안 된다.
 *  ⚠️ 이 함수는 '이름으로 이미 고른' 스킬에만 쓴다. 아무 스킬에나 쓰면 엉뚱한 %를 집는다. */
function expPctOf(effect: string): number | null {
  const m = effect.match(SKILL_EXP_PCT)
         ?? effect.match(SKILL_HUNT_EXP_PCT)
         ?? effect.match(EXP_PCT_AFTER);
  return m ? parseFloat(m[1]) : null;
}
/** 이름에 keyword가 든 스킬들 중 경험치 획득량이 가장 큰 값.
 *  합이 아니라 최대인 이유 — 프리셋·중복 조회로 같은 스킬이 두 번 들어와도 부풀지 않게. */
function parseNamedExp(skills: RawSkill[], keyword: string): number {
  let best = 0;
  for (const sk of skills) {
    if (!squash(sk.skill_name).includes(keyword)) continue;
    const pct = expPctOf(String(sk.skill_effect ?? ''));
    if (pct != null) best = Math.max(best, pct);
  }
  return best;
}

/** 홀리 심볼 계열.
 *
 *  비숍은 3차 '홀리 심볼'(최대 50%) + 하이퍼 '홀리 심볼 - 익스피리언스'(+20%p) = 70%,
 *  나머지 직업은 5차 '쓸만한 홀리 심볼'(최대 35%)만 있다. 본 스킬은 직업에 따라 하나뿐이라
 *  최대를 쓰고, 하이퍼는 거기에 더한다(곱이 아니라 합 — 50 + 20 = 70).
 *
 *  ⚠️ 하이퍼는 본 스킬 문구와 달라(「홀리 심볼의 경험치 획득량 증가량 n% 증가」 꼴) SKILL_EXP_PCT로는
 *     안 잡힌다. 그래서 이름으로 고르고 첫 % 수치만 집는다 — 이 스킬의 효과는 경험치 하나뿐이다.
 *  ⚠️ 본 스킬이 없으면 하이퍼만으로는 효과가 없으므로 0을 돌려준다(하이퍼만 집히는 일 방지). */
function parseHolySymbol(skills: RawSkill[]): number {
  let base = 0;
  let hyper = 0;
  for (const sk of skills) {
    const name = squash(sk.skill_name);
    if (!name.includes(HOLY_SYMBOL_NAME)) continue;
    const effect = String(sk.skill_effect ?? '');
    if (name.includes(HOLY_HYPER_NAME)) {
      const m = effect.match(ANY_PCT);
      if (m) hyper = Math.max(hyper, parseFloat(m[1]));
    } else {
      const pct = expPctOf(effect);
      if (pct != null) base = Math.max(base, pct);
    }
  }
  return base > 0 ? Math.round((base + hyper) * 100) / 100 : 0;
}

const ELF_BLESSING_NAME = '엘프의축복';
/** 「경험치 획득량 n% 증가」 — 보약의 '획득 경험치'와 글자 순서가 달라 서로 섞이지 않는다 */
const ELF_EXP_PCT = /경험치 획득량\s*(\d+(?:\.\d+)?)\s*%\s*증가/;

interface RawSkill { skill_name?: unknown; skill_level?: unknown; skill_effect?: unknown; skill_icon?: unknown }

/** 중첩된 응답에서 skill_name을 가진 객체만 끌어모은다 — 프리셋 모양이 바뀌어도 놓치지 않게 */
function collectSkills(v: unknown, out: RawSkill[], depth = 0): void {
  if (depth > 6 || !v || typeof v !== 'object') return;
  if (Array.isArray(v)) { for (const x of v) collectSkills(x, out, depth + 1); return; }
  const o = v as Record<string, unknown>;
  if ('skill_name' in o) out.push(o as RawSkill);
  for (const x of Object.values(o)) collectSkills(x, out, depth + 1);
}

/** 엘프의 축복(메르세데스 링크) 수치.
 *
 *  skill_effect의 「경험치 획득량 n% 증가」를 그대로 읽는다. 이 문자열은 마스터 레벨이 아니라
 *  현재 레벨 기준으로 오므로(Lv.2 → 15%) 레벨 표를 따로 들 필요가 없다 — 레벨별 수치가
 *  패치로 바뀌어도 문자열 쪽은 알아서 따라온다.
 *
 *  ⚠️ owned(이 캐릭터가 남에게 주는 링크)는 제외한다 — 자기 자신에게는 안 붙는다.
 *  ⚠️ 프리셋이 여러 벌 오면 그중 수치가 가장 높은 것을 쓴다('쓸 수 있는 최대'). */
function parseLinkExp(data: Record<string, unknown>): { pct: number; level: number } {
  let best = { pct: 0, level: 0 };
  for (const [key, value] of Object.entries(data)) {
    if (!/link_skill/i.test(key) || /owned/i.test(key)) continue;
    const skills: RawSkill[] = [];
    collectSkills(value, skills);
    for (const sk of skills) {
      if (!squash(sk.skill_name).includes(ELF_BLESSING_NAME)) continue;
      const m = String(sk.skill_effect ?? '').match(ELF_EXP_PCT);
      if (!m) continue;
      const pct = parseFloat(m[1]);
      if (pct > best.pct) best = { pct, level: Number(sk.skill_level) || 0 };
    }
  }
  return best;
}

/** 한 줄에서 '경험치' 뒤에 처음 오는 % 수치.
 *  한 줄에 메소 획득량 등이 함께 적혀 있어도 섞이지 않도록 '경험치'에 붙여서 찾는다.
 *  쉼표·마침표를 넘지 않으므로 같은 문장 안의 수치만 집는다. */
const EXP_PCT_AFTER = /경험치[^,\n]*?(\d+(?:\.\d+)?)\s*%/;
/** 위에서 못 찾았을 때 쓰는 보루 — 그 줄의 첫 % 수치.
 *  문구를 특정하기 어려운 스킬(비숍 하이퍼)에서도 쓴다. */
const ANY_PCT = /(\d+(?:\.\d+)?)\s*%/;

/** 몬스터파크 보약 수치.
 *
 *  ⚠️ 정확한 문장으로 매칭하지 않는다. 인게임 문구가 계속 바뀌어서
 *     (「몬스터파크 퇴장 시 획득하는 경험치 n% 증가」 → 「몬스터파크 클리어 경험치 n% 증가」)
 *     문장을 박아두면 새 보약이 조용히 0%로 잡혔다. 그래서 '한 줄에 몬스터파크와 경험치가
 *     함께 있으면 그 줄의 경험치 %를 더한다'로 느슨하게 둔다.
 *
 *  ⚠️ 증가/감소를 가리지 않는다 — 보약으로 디버프를 주지는 않는다는 전제다.
 *     만약 제한·감소 문구가 붙은 보약이 나오면 그 수치도 그대로 더해지므로 여기를 손봐야 한다.
 *
 *  ⚠️ 한 보약이 두 문구를 같이 가지면 줄마다 더해진다(예: 퇴장 30% + 클리어 30% = 60%).
 *     같은 효과를 다르게 적은 것이라면 중복이 되니 그때는 문구를 확인하고 걸러야 한다. */
function parseMonsterParkPct(effect: string): number {
  let total = 0;
  for (const line of effect.split(/\r?\n/)) {
    if (!line.includes('몬스터파크') || !line.includes('경험치')) continue;
    const m = line.match(EXP_PCT_AFTER) ?? line.match(ANY_PCT);
    if (m) total += parseFloat(m[1]);
  }
  return Math.round(total * 100) / 100;
}

/** 사냥 경험치 보약 — 「획득 경험치 / 경험치 획득량 / 추가 경험치 n.n% 증가」. 소수점이 붙는다(예: 1.5%).
 *  같은 효과가 보약마다 다른 순서로 적혀 온다(아이리스의 가호는 「경험치 획득량 30% 증가」).
 *
 *  ⚠️ 몬스터파크·에픽 던전·트레져 헌터 문구('트레져 헌터 경험치 획득량' 등)와 겹칠 수 있어
 *     그 셋을 언급한 줄은 아예 건너뛴다(이중으로 더해지는 사고를 막는다).
 *  ⚠️ 일일퀘스트 「획득 경험치 30%, 획득 심볼 …」은 % 뒤에 '증가'가 바로 붙지 않아 안 잡힌다 — 의도다.
 *  ⚠️ 메르세데스 링크(엘프의 축복)도 「경험치 획득량」이지만 link-skill 엔드포인트에서 따로 읽어 0차 스킬과 섞이지 않는다. */
const HUNT_EXP_PCT = /(?:획득 경험치|경험치 획득량|추가 경험치)\s*(\d+(?:\.\d+)?)\s*%\s*증가/g;

/** 버닝 스킬 — skill_effect가 비어서 오므로 이름만 보고 20%로 둔다(보약 칸에 합친다).
 *  둘 다 있어도 한 번만 더한다. 이름은 띄어쓰기를 지우고 비교한다. */
const BURNING_SKILL_NAMES = new Set(['버닝BEYONDMAX', '하이퍼버닝MAX']);
const BURNING_EXP_PCT = 20;

function parseHuntExpPct(effect: string): number {
  let total = 0;
  for (const line of effect.split(/\r?\n/)) {
    if (line.includes('몬스터파크') || line.includes('에픽 던전') || line.includes('트레져 헌터')) continue;
    for (const m of line.matchAll(HUNT_EXP_PCT)) total += parseFloat(m[1]);
  }
  // 0.1 + 0.2 같은 부동소수 찌꺼기를 없앤다
  return Math.round(total * 100) / 100;
}

function parseBonuses(skills: { skill_name: string; skill_effect: string | null; skill_icon: string | null }[]): SkillBuffResult {
  let monsterParkBonus = 0;
  let epicDungeonBonus = 0;
  let treasureBonus = 0;
  let huntExpBonus = 0;
  const monsterParkBonuses: SkillBonusEntry[] = [];
  const epicDungeonBonuses: SkillBonusEntry[] = [];
  const treasureBonuses: SkillBonusEntry[] = [];
  const huntExpBonuses: SkillBonusEntry[] = [];
  let burningAdded = false;

  for (const skill of skills) {
    const effect = skill.skill_effect ?? '';

    let match;
    const skillMonPark = parseMonsterParkPct(effect);
    if (skillMonPark > 0) {
      monsterParkBonus += skillMonPark;
      monsterParkBonuses.push({ name: skill.skill_name, pct: skillMonPark, icon: skill.skill_icon ?? null });
    }

    const epicRegex = /에픽 던전 기본 경험치 보상 획득량 (\d+)% 증가/g;
    let skillEpic = 0;
    while ((match = epicRegex.exec(effect)) !== null) {
      skillEpic += parseInt(match[1]);
    }
    if (skillEpic > 0) {
      epicDungeonBonus += skillEpic;
      epicDungeonBonuses.push({ name: skill.skill_name, pct: skillEpic, icon: skill.skill_icon ?? null });
    }

    const treasureRegex = /트레져 헌터 경험치 획득량 (\d+)% 증가/g;
    let skillTreasure = 0;
    while ((match = treasureRegex.exec(effect)) !== null) {
      skillTreasure += parseInt(match[1]);
    }
    if (skillTreasure > 0) {
      treasureBonus += skillTreasure;
      treasureBonuses.push({ name: skill.skill_name, pct: skillTreasure, icon: skill.skill_icon ?? null });
    }

    let skillHunt = parseHuntExpPct(effect);
    if (!burningAdded && BURNING_SKILL_NAMES.has(squash(skill.skill_name).toUpperCase())) {
      skillHunt += BURNING_EXP_PCT;
      burningAdded = true;
    }
    if (skillHunt > 0) {
      huntExpBonus += skillHunt;
      huntExpBonuses.push({ name: skill.skill_name, pct: skillHunt, icon: skill.skill_icon ?? null });
    }
  }

  huntExpBonus = Math.round(huntExpBonus * 100) / 100;
  return {
    monsterParkBonus, epicDungeonBonus, treasureBonus,
    monsterParkBonuses, epicDungeonBonuses, treasureBonuses,
    huntExpBonus, huntExpBonuses,
    // 아래 셋은 다른 엔드포인트/다른 grade라 GET에서 덮어쓴다
    linkExpBonus: 0, linkExpLevel: 0,
    holySymbolBonus: 0, solJanusBonus: 0,
    masterLabelExpBonus: 0,
  };
}

/** 마스터라벨 성장 플러스(0차) — skill_effect가 비어 있고 %도 안 적혀 와서 스킬 레벨로 정한다 */
function parseMasterLabelPlus(skills: { skill_name: string; skill_level?: number }[]): number {
  const skill = skills.find(s => String(s.skill_name ?? '').replace(/\s+/g, '') === '마스터라벨성장플러스');
  const level = Math.min(Math.max(Number(skill?.skill_level) || 0, 0), MASTER_LABEL_PLUS_PCT.length - 1);
  return MASTER_LABEL_PLUS_PCT[level];
}

/** 추가로 훑는 스킬 등급.
 *  3 = 비숍 '홀리 심볼', hyperpassive = '홀리 심볼 - 익스피리언스',
 *  5 = '쓸만한 홀리 심볼', 6 = 솔 야누스 추정.
 *  이름으로 찾으므로 엉뚱한 grade가 섞여도 해가 없다 — 못 찾으면 0이 된다. */
const EXTRA_GRADES = ['3', '5', '6', 'hyperpassive'] as const;
/** 이름 비교용 — 띄어쓰기를 지우고 본다('홀리 심볼'·'홀리심볼' 둘 다 받게) */
const squash = (v: unknown) => String(v ?? '').replace(/\s+/g, '');
const HOLY_SYMBOL_NAME = '홀리심볼';
/** 비숍 하이퍼 '홀리 심볼 - 익스피리언스' — 이름에 '홀리 심볼'도 들어 있어 본 스킬과 갈라야 한다 */
const HOLY_HYPER_NAME = '익스피리언스';
const SOL_JANUS_NAME = '솔야누스';

const skillUrl = (ocid: string, grade: string) =>
  `https://open.api.nexon.com/maplestory/v1/character/skill?ocid=${encodeURIComponent(ocid)}&character_skill_grade=${grade}`;

export async function GET(req: NextRequest) {
  const ocid = req.nextUrl.searchParams.get('ocid');
  if (!ocid) return NextResponse.json({ error: 'ocid가 필요합니다' }, { status: 400 });

  const apiKey = process.env.NEXON_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'API 키가 설정되지 않았습니다' }, { status: 500 });

  try {
    const headers = { 'x-nxopen-api-key': apiKey };
    // 캐시하지 않는다(2026-12-31) — revalidate는 만료 후 첫 요청에 옛 값을 주는 stale-while-revalidate라
    // 보약 등이 한 번 늦게 바뀌었다. 연타는 클라이언트 1분 쿨다운(REFRESH_COOLDOWN)이 막는다.
    const cache = 'no-store' as const;
    // 링크 스킬과 추가 grade는 라우트를 따로 두지 않고 여기서 같이 부른다 — 전부 '스킬에서 읽는
    // 보너스'고, 라우트를 늘리면 조회 한 번당 Vercel 함수 호출이 그만큼 늘어난다.
    // (넥슨 쪽 호출은 늘지만 그건 Vercel 과금 대상이 아니다.)
    const [res, linkRes, ...extraRes] = await Promise.all([
      fetchWithTimeout(skillUrl(ocid, '0'), { headers, cache }),
      // 아래 것들은 실패해도 보약까지 같이 죽이지 않는다
      fetchWithTimeout(
        `https://open.api.nexon.com/maplestory/v1/character/link-skill?ocid=${encodeURIComponent(ocid)}`,
        { headers, cache }
      ).catch(() => null),
      ...EXTRA_GRADES.map(g => fetchWithTimeout(skillUrl(ocid, g), { headers, cache }).catch(() => null)),
    ]);

    if (!res.ok) {
      return NextResponse.json({ error: `Nexon API 오류 (${res.status})` }, { status: res.status });
    }

    const data = await res.json();
    const skills: { skill_name: string; skill_effect: string | null; skill_icon: string | null; skill_level?: number }[] = data.character_skill ?? [];
    const result: SkillBuffResult = parseBonuses(skills);

    if (linkRes?.ok) {
      const link = parseLinkExp(await linkRes.json());
      result.linkExpBonus = link.pct;
      result.linkExpLevel = link.level;
    }

    // grade 0과 추가 grade를 모두 모아 이름으로 찾는다 — 직업마다 스킬이 있는 grade가 달라서
    // (비숍은 3차 '홀리 심볼', 나머지는 5차 '쓸만한 홀리 심볼') 한 grade만 봐서는 못 찾는다.
    const pooled: RawSkill[] = [...skills];
    for (const r of extraRes) {
      if (!r?.ok) continue;
      collectSkills((await r.json()).character_skill, pooled);
    }
    result.holySymbolBonus = parseHolySymbol(pooled);
    result.solJanusBonus = parseNamedExp(pooled, SOL_JANUS_NAME);
    result.masterLabelExpBonus = parseMasterLabelPlus(skills);

    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      return NextResponse.json({ error: 'API 응답 시간이 초과됐습니다' }, { status: 504 });
    }
    return NextResponse.json({ error: '네트워크 오류가 발생했습니다' }, { status: 500 });
  }
}
