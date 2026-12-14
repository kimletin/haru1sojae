import { NextRequest, NextResponse } from 'next/server';

const TIMEOUT_MS = 8000;

function fetchWithTimeout(url: string, options: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

/** 추가 경험치 획득량 모달을 자동으로 채우는 값들 (스킬에서 읽는 것은 skill 라우트가 맡는다) */
export interface ExpBonusResult {
  /** 유니온 공격대원 효과의 '경험치 획득량 n% 증가' 합계 (제로 유니온) */
  raiderExpBonus: number;
  /** 유니온 배치 효과 프리셋 중 '획득 경험치 n% 증가'가 가장 큰 값 */
  placementExpBonus: number;
  /** 유니온 아티팩트의 '추가 경험치 획득 n% 증가' 합계 */
  artifactExpBonus: number;
  /** 하이퍼스탯 프리셋 중 '획득 경험치 n% 증가'가 가장 큰 값 */
  hyperStatExpBonus: number;
  /** 그랜드 어센틱 심볼의 symbol_exp_rate 합계 (2개 전부 만렙이면 100%) */
  grandAuthenticExpBonus: number;
  /** 성장 레벨 11 이상인 어센틱 심볼의 '추가 경험치 획득 +n%' 합계 (6개면 60%) */
  authenticExpBonus: number;
  /** 칭호 프리셋 중 '추가 경험치 +n%'가 가장 큰 값 */
  titleExpBonus: number;
  /** 장비 프리셋 중 정령의 펜던트 'n%의 추가 경험치'가 가장 큰 값 */
  pendantExpBonus: number;
}

/** 공격대원 효과 — 「경험치 획득량 n% 증가」 */
const RAIDER_EXP = /경험치 획득량\s*(\d+(?:\.\d+)?)\s*%\s*증가/g;
/** 배치 효과 — 「획득 경험치 n% 증가」. 공격대원 쪽과 글자 순서가 달라 서로 섞이지 않는다. */
const PLACEMENT_EXP = /획득 경험치\s*(\d+(?:\.\d+)?)\s*%\s*증가/g;
/** 아티팩트 — 「추가 경험치 획득 n% 증가」. 위 둘과도 글자가 겹치지 않는다
 *  (이 문구에는 '획득 경험치'도 '경험치 획득량'도 부분 문자열로 들어 있지 않다).
 *  ⚠️ 한 효과에 여러 옵션이 쉼표로 붙어 온다 — 「추가 경험치 획득 6% 증가, 다수 공격 스킬의 …」. */
const ARTIFACT_EXP = /추가 경험치 획득\s*(\d+(?:\.\d+)?)\s*%\s*증가/g;
/** 어센틱 심볼 — 「추가 경험치 획득 +10%」.
 *  ⚠️ 아티팩트와 앞글자가 같지만 이쪽은 '증가'가 없고 '+'가 붙는다. 그 '+' 하나로 갈린다. */
const SYMBOL_EXP = /추가 경험치 획득\s*\+\s*(\d+(?:\.\d+)?)\s*%/g;
/** 칭호 — 「추가 경험치 +100%」. '획득'도 '증가'도 없어 위 둘과 겹치지 않는다. */
const TITLE_EXP = /추가 경험치\s*\+\s*(\d+(?:\.\d+)?)\s*%/g;
/** 정령의 펜던트 — 「착용 시 60%의 추가 경험치 효과를 얻습니다」. 숫자가 문구 앞에 온다. */
const PENDANT_EXP = /(\d+(?:\.\d+)?)\s*%의 추가 경험치/g;

/** 중첩된 응답에서 문자열만 전부 끌어모은다.
 *  효과가 문자열 배열로 올지 { stat_field_effect } 꼴의 객체로 올지가 엔드포인트마다 달라서
 *  필드 모양을 박아두지 않는다 — 넥슨이 모양을 바꿔도 수치를 놓치지 않게. */
function collectStrings(v: unknown, out: string[], depth = 0): void {
  if (depth > 6) return;
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) for (const x of v) collectStrings(x, out, depth + 1);
  else if (v && typeof v === 'object') for (const x of Object.values(v)) collectStrings(x, out, depth + 1);
}

function sumPct(strings: string[], re: RegExp): number {
  let total = 0;
  for (const s of strings) for (const m of s.matchAll(re)) total += parseFloat(m[1]);
  return Math.round(total * 100) / 100;
}

/** 프리셋이 여러 벌 오는 응답에서 가장 큰 값을 고른다(유니온 배치 · 하이퍼스탯 공용).
 *  지금 쓰는 프리셋이 제일 좋다는 보장이 없어 '쓸 수 있는 최대'로 본다.
 *
 *  ⚠️ 프리셋 필드 이름을 박아두지 않는다 — union_state_stat_preset처럼 여러 벌이 배열로 올 수도,
 *     hyper_stat_preset_1 식으로 번호가 붙은 필드로 나뉘어 올 수도 있다. 이름에 preset이
 *     들어간 필드를 전부 후보로 본다. use_preset_no('2')나 _remain_point(숫자)는 수치 문구가
 *     없어 저절로 걸러진다.
 *  ⚠️ 배열은 원소 단위로 풀어 보므로 '한 프리셋 안에 경험치 항목이 둘'이면 합이 아니라 각각으로
 *     본다. 지금은 유니온·하이퍼스탯 모두 프리셋당 경험치 항목이 하나라 결과가 같다. */
function maxOverPresets(data: Record<string, unknown>, re: RegExp): number {
  return maxOverFields(data, /preset/i, re, true);
}

/** 이름이 keyRe에 걸리는 최상위 필드를 각각 한 벌로 보고 그중 최대를 고른다.
 *  유니온 배치·하이퍼스탯은 '…preset…' 필드를, 칭호는 title·title_preset1~3을,
 *  정펜은 item_equipment·item_equipment_preset_1~3을 한 벌씩 본다.
 *
 *  ⚠️ 배열은 원소 단위로 풀지 않고 한 벌로 묶어 합산한다 — 장비 프리셋은 한 벌(= 배열 하나)이
 *     통째로 갈아끼워지기 때문. 유니온처럼 배열 하나가 여러 프리셋인 경우는 아래 spread로 푼다. */
function maxOverFields(data: Record<string, unknown>, keyRe: RegExp, re: RegExp, splitArrays = false): number {
  const groups: unknown[] = [];
  for (const [key, value] of Object.entries(data)) {
    if (!keyRe.test(key)) continue;
    if (splitArrays && Array.isArray(value)) groups.push(...value);
    else groups.push(value);
  }

  // 해당 필드가 아예 없으면 응답 전체에서 찾는다(프리셋 없이 효과만 주는 경우)
  if (groups.length === 0) {
    if (!splitArrays) return 0;
    const all: string[] = [];
    collectStrings(data, all);
    return sumPct(all, re);
  }

  let best = 0;
  for (const group of groups) {
    const strings: string[] = [];
    collectStrings(group, strings);
    best = Math.max(best, sumPct(strings, re));
  }
  return best;
}

/** 하이퍼스탯 '획득 경험치'. stat_increase가 「획득 경험치 10.0% 증가」 꼴로 오고, 찍지 않은
 *  칸은 stat_increase가 null이라 문자열만 모아 보면 저절로 빠진다. 문구는 배치 효과와 같다. */
const parseHyperStat = (data: Record<string, unknown>) => maxOverPresets(data, PLACEMENT_EXP);

/** 칭호 '추가 경험치 +n%' — 지금 낀 프리셋이 제일 좋다는 보장이 없어 1~3 중 최대로 본다.
 *  (disable_flag는 보지 않는다 — 끼워 쓸 수 있는 칭호면 쓴다고 본다.) */
const parseTitle = (data: Record<string, unknown>) => maxOverFields(data, /^title/, TITLE_EXP);

/** 정령의 펜던트 — 일반 30% / MVP 블랙 60%처럼 종류마다 달라 설명문에서 수치를 읽는다.
 *  슬롯 이름이 아니라 문구로 찾는다 — 「n%의 추가 경험치」는 정펜에만 쓰이는 어형이다. */
const parsePendant = (data: Record<string, unknown>) => maxOverFields(data, /^item_equipment/, PENDANT_EXP);

const GRAND_SYMBOL = '그랜드';
const AUTHENTIC_SYMBOL = '어센틱심볼';
/** 어센틱 심볼이 추가 경험치를 주기 시작하는 성장 레벨 */
const AUTHENTIC_MIN_LEVEL = 11;

interface RawSymbol {
  symbol_name?: string;
  symbol_level?: number;
  symbol_exp_rate?: string;
  symbol_other_effect_description?: string | null;
}

/** 그랜드 어센틱 심볼 — symbol_exp_rate가 이미 계산된 값이라 그대로 더한다.
 *  11레벨 "50%"가 인게임 공식 4n+6과 맞아떨어지므로 공식을 다시 쓰지 않는다 — 넥슨이 수치를
 *  바꿔도 따라간다. 아케인·어센틱은 이 값이 "0%"라 그랜드만 걸린다. */
function parseGrandAuthentic(symbols: RawSymbol[]): number {
  let total = 0;
  for (const sym of symbols) {
    if (!String(sym.symbol_name ?? '').includes(GRAND_SYMBOL)) continue;
    total += parseFloat(String(sym.symbol_exp_rate ?? '0')) || 0;
  }
  return Math.round(total * 100) / 100;
}

/** 어센틱 심볼 — 성장 레벨 11 이상인 것만 개당 10%.
 *  수치는 안내문에서 읽되 레벨로 한 번 더 거른다 — 11레벨 미만에도 그 안내문이 붙는지 확인된
 *  응답이 없어, 레벨 조건까지 걸어야 과대계산을 막는다.
 *  ⚠️ '그랜드 어센틱심볼'도 이름에 '어센틱심볼'을 품고 있어 따로 뺀다. */
function parseAuthentic(symbols: RawSymbol[]): number {
  let total = 0;
  for (const sym of symbols) {
    const name = String(sym.symbol_name ?? '');
    if (!name.includes(AUTHENTIC_SYMBOL) || name.includes(GRAND_SYMBOL)) continue;
    if ((Number(sym.symbol_level) || 0) < AUTHENTIC_MIN_LEVEL) continue;
    total += sumPct([String(sym.symbol_other_effect_description ?? '')], SYMBOL_EXP);
  }
  return Math.round(total * 100) / 100;
}

/** 아티팩트 효과. union_artifact_effect의 name을 긁고, 그 필드가 없으면 응답 전체에서 찾는다. */
function parseArtifact(data: Record<string, unknown>): number {
  const strings: string[] = [];
  collectStrings(data.union_artifact_effect ?? data, strings);
  return sumPct(strings, ARTIFACT_EXP);
}

export async function GET(req: NextRequest) {
  const ocid = req.nextUrl.searchParams.get('ocid');
  if (!ocid) return NextResponse.json({ error: 'ocid가 필요합니다' }, { status: 400 });

  const apiKey = process.env.NEXON_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'API 키가 설정되지 않았습니다' }, { status: 500 });

  try {
    const headers = { 'x-nxopen-api-key': apiKey };
    const next = { revalidate: 60 };
    // 추가 경험치 모달을 채우는 소스를 한 라우트에 모은다 — 라우트를 늘리면 조회 한 번당
    // Vercel 함수 호출이 그만큼 늘어난다. (넥슨 쪽 호출은 늘지만 그건 Vercel 과금 대상이 아니다.)
    const [res, artifactRes, hyperRes, symbolRes, itemRes] = await Promise.all([
      fetchWithTimeout(
        `https://open.api.nexon.com/maplestory/v1/user/union-raider?ocid=${encodeURIComponent(ocid)}`,
        { headers, next }
      ),
      // 아래 것들은 실패해도 공격대원·배치까지 같이 죽이지 않는다
      fetchWithTimeout(
        `https://open.api.nexon.com/maplestory/v1/user/union-artifact?ocid=${encodeURIComponent(ocid)}`,
        { headers, next }
      ).catch(() => null),
      fetchWithTimeout(
        `https://open.api.nexon.com/maplestory/v1/character/hyper-stat?ocid=${encodeURIComponent(ocid)}`,
        { headers, next }
      ).catch(() => null),
      fetchWithTimeout(
        `https://open.api.nexon.com/maplestory/v1/character/symbol-equipment?ocid=${encodeURIComponent(ocid)}`,
        { headers, next }
      ).catch(() => null),
      // 칭호와 정펜이 같은 응답에 들어 있어 한 번만 부른다
      fetchWithTimeout(
        `https://open.api.nexon.com/maplestory/v1/character/item-equipment?ocid=${encodeURIComponent(ocid)}`,
        { headers, next }
      ).catch(() => null),
    ]);

    if (!res.ok) {
      return NextResponse.json({ error: `Nexon API 오류 (${res.status})` }, { status: res.status });
    }

    const data: Record<string, unknown> = await res.json();
    const raiderStrings: string[] = [];
    collectStrings(data.union_raider_stat, raiderStrings);

    const symbols: RawSymbol[] = symbolRes?.ok ? ((await symbolRes.json()).symbol ?? []) : [];
    // 칭호·정펜은 응답이 같아 한 번만 읽어 둘이 나눠 쓴다
    const itemData: Record<string, unknown> = itemRes?.ok ? await itemRes.json() : {};

    const result: ExpBonusResult = {
      raiderExpBonus: sumPct(raiderStrings, RAIDER_EXP),
      placementExpBonus: maxOverPresets(data, PLACEMENT_EXP),
      artifactExpBonus: artifactRes?.ok ? parseArtifact(await artifactRes.json()) : 0,
      hyperStatExpBonus: hyperRes?.ok ? parseHyperStat(await hyperRes.json()) : 0,
      grandAuthenticExpBonus: parseGrandAuthentic(symbols),
      authenticExpBonus: parseAuthentic(symbols),
      titleExpBonus: parseTitle(itemData),
      pendantExpBonus: parsePendant(itemData),
    };
    return NextResponse.json(result);
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      return NextResponse.json({ error: 'API 응답 시간이 초과됐습니다' }, { status: 504 });
    }
    return NextResponse.json({ error: '네트워크 오류가 발생했습니다' }, { status: 500 });
  }
}
