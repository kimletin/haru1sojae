// 종합 계산(/sim/calc)이 다루는 컨텐츠 정의.
//
// ⚠️ 넣는 기준: **캐릭터 레벨만 보고 1단위 경험치가 정해지는** 소모품.
//    부스터·트레져 헌터는 캐릭터가 아니라 '잡는 몹 레벨'과 추가 경험치 %에 따라 값이 달라져
//    같은 축에 못 올린다(효율표에서 챌린저스 패스를 마릿수 기준으로 바꾸려다 접은 것과 같은 이유).
//    에픽 던전·몬스터파크는 존·단계·요일·보약까지 받아야 해서 표 하나로 못 담는다 — 노드마다 그 값으로
//    표를 즉석에서 만든다(resolveCombo). 아래 COMBO_CONTENTS에는 고정 표를 가진 것만 둔다.
//
// 표는 전부 레벨이 오를수록 값이 커지고 어느 레벨부터 같아진다(몹 경험치가 Lv.309에서 멈춰서,
// 블루베리는 Lv.284 상한이라). 그래서 '언제 먹느냐'가 결과를 바꾼다 — 순서 탐색은 simMath 참고.

import { DIVE_MAP_EXP } from '@/data/vipSauna';
import { DESERT_SNOW_EXP } from '@/data/desertSnow';
import { SUPER_EXP_COUPON } from '@/data/superExpCoupon';
import { GROWTH_POTIONS } from '@/data/growthPotion';
import { BLUEBERRY_EXP } from '@/data/blueberry';
import { MEKABERRY_EXP } from '@/data/mekaberry';
import { CRIMSON_MEKABERRY_EXP } from '@/data/crimsonMekaberry';
import { HAIMOUNTAIN, ANGLER_COMPANY, NIGHTMARE_SANCTUARY, AURUM_REGIS, type EpicDungeonData } from '@/data/epicDungeon';
import { EPIC_DUNGEON_ZONES, epicZoneShortLabel } from '@/data/epicDungeonZones';
import { MONSTER_PARK_EXP, MONSTER_PARK_ZONES } from '@/data/monsterPark';
import { MONSTER_EXP, mobExpFor } from '@/data/monsterExp';
import { FRIGID_PUXILLIAN_CRYSTAL, GOLDRICH_BANK, boosterExpPerUse, type BoosterItem } from '@/data/boosterItems';
import { LEVELS, LEVEL_EXP } from '@/data/levelExp';
import { BEYOND_MAX_LEVEL, MAX_LEVEL } from '@/data/levelRange';
import type { ComboBlock, EpicDungeonZone, SundayType } from '@/types';

/** 레벨업 때 넘친 몫을 어떻게 넘기는가 — 컨텐츠별 기존 시뮬레이터와 같은 모델을 써야 결과가 맞는다.
 *  carry   : 넘친 경험치를 그대로 다음 레벨로 이월한다 (교환권 · 잠수맵)
 *  rescale : 남은 몫을 '다음 레벨의 1개 값' 기준으로 다시 환산한다 (농장 — 입장권 하나가
 *            경험치통의 일정 비율을 채우는 방식이라, 레벨이 오르면 남은 비율도 새 값으로 쳐야 한다) */
export type ComboOverflow = 'carry' | 'rescale';

export interface ComboContent {
  /** 입력값 저장 키 */
  key: string;
  /** 정식 명칭 */
  name: string;
  /** 좁은 칸·결과 목록에서 쓰는 짧은 이름 */
  short: string;
  /** assetSlug에 등록된 아이콘 이름 */
  icon: string;
  /** 막대 그래프에서 이 컨텐츠가 올린 구간을 칠하는 색.
   *  라이트·다크 양쪽에서 읽히는 중간 명도만 쓴다(테일윈드 클래스는 동적 생성이 안 돼 hex로 둔다) */
  color: string;
  /** 입력칸 단위 표기 */
  inputUnit: string;
  /** 소수점 입력 허용 (시간) */
  decimal?: boolean;
  /** 레벨별 경험치 표 */
  table: Record<number, number>;
  /** 입력 1단위가 '최소 단위' 몇 개인가.
   *  잠수맵은 5초마다 경험치가 들어와 1시간 = 틱 720개다(기존 잠수맵 시뮬레이터와 같은 모델).
   *  개수형은 1개가 곧 최소 단위다. */
  unitsPerInput: number;
  /** 최소 단위 1개의 경험치 = table[lv] / expDivisor */
  expDivisor: number;
  /** true면 레벨 구간에 따라 효율(배수)이 달라지는 컨텐츠 — 노드 귀퉁이의 안내 탭이 구간별 배수를 보여 준다(블루베리·메카베리) */
  tiered?: boolean;
  /** true면 개수를 세지 않고 table[레벨]을 '통째로 넣을 경험치'로 본다(사냥) — 레벨업을 몇 번이고 넘으며 다 쓴다 */
  lump?: boolean;
  overflow: ComboOverflow;
  /** 이벤트 한정이면 기간('M/D-M/D') */
  eventPeriod?: string;
}

/** 1시간 표를 5초 틱으로 쪼개 쓰는 잠수형 — 둘이 완전히 같은 모양이라 함께 만든다 */
const diveLike = (key: string, name: string, short: string, icon: string, color: string, table: Record<number, number>, eventPeriod?: string): ComboContent => ({
  key, name, short, icon, color, table, eventPeriod,
  inputUnit: '시간', decimal: true,
  unitsPerInput: 720, expDivisor: 720,
  overflow: 'carry',
});

/** 개수로 먹이는 것 */
const countLike = (key: string, name: string, short: string, icon: string, color: string, table: Record<number, number>, overflow: ComboOverflow): ComboContent => ({
  key, name, short, icon, color, table, overflow,
  inputUnit: '개',
  unitsPerInput: 1, expDivisor: 1,
});

// '사막에 눈이 내리면' 이벤트 한정(2026-12-17 ~ 2027-02-17) — 종료 후 이 줄도 함께 지운다
// (잠수맵 메뉴의 DIVE_FACILITIES 주석에 적어 둔 목록과 같이 치운다)
// 컨텐츠 고르는 창은 이 순서대로 칸을 놓는다 — 이벤트는 맨 앞
export const COMBO_CONTENTS: readonly ComboContent[] = [
  diveLike('desertsnow', '사막의 함박눈', '사막의 함박눈', '사막의 함박눈', '#5dcaa5', DESERT_SNOW_EXP, '12/17-2/17'),
  diveLike('divemap', '사우나/리조트', '사우나/리조트', 'MVP 리조트', '#1d9e75', DIVE_MAP_EXP),
  countLike('expcoupon', '상급 EXP 교환권', '상급 EXP', '상급 EXP 교환권', '#378add', SUPER_EXP_COUPON, 'carry'),
  { ...countLike('blueberry', '블루베리 농장 입장권', '블루베리', '블루베리 농장', '#7f77dd', BLUEBERRY_EXP, 'rescale'), tiered: true },
  { ...countLike('mekaberry', '메카베리 농장 입장권', '메카베리', '메카베리 농장', '#ba7517', MEKABERRY_EXP, 'rescale'), tiered: true },
  countLike('crimson', '크림슨 메카베리 농장 입장권', '크림슨 메카베리', '크림슨 메카베리 농장', '#d85a30', CRIMSON_MEKABERRY_EXP, 'rescale'),
];

export const COMBO_BY_KEY: ReadonlyMap<string, ComboContent> = new Map(COMBO_CONTENTS.map(c => [c.key, c]));

/** 그 컨텐츠를 쓸 수 있는 최소 레벨 — 표의 첫 레벨이 곧 답이다(메카베리 계열은 280부터 표가 있다).
 *  따로 상수를 두지 않는 이유는 표가 유일한 출처여야 둘이 어긋나지 않기 때문이다. */
export function comboMinLevel(c: ComboContent): number {
  return Math.min(...Object.keys(c.table).map(Number));
}

// ─── 노드마다 값이 달라지는 컨텐츠(에픽 던전 · 몬스터파크) ───────────────────────────────────────

/** 컨텐츠 고르는 창의 한 칸 — 고정 컨텐츠는 그대로, 매개변수형은 이름과 아이콘만 */
export type ComboPickerItem = Pick<ComboContent, 'key' | 'short' | 'icon' | 'eventPeriod'>;

/** 정사각형 칸(컨텐츠 고르는 창 · 노드)에 쓰는 이름. 칸이 좁아 저절로 접히면 어디서 끊길지 몰라서 긴 이름은 끊을 자리를 정해 둔다 — '/'가 줄바꿈 */
const SQUARE_LABELS: Record<string, string> = {
  expcoupon: '상급 EXP/교환권',
  blueberry: '블루베리 농장',
  mekaberry: '메카베리 농장',
  crimson: '크림슨/메카베리 농장',
  frigid: '혹한의/폭실리언 결정',
  goldrich: '골드리치의/저금통',
  growth: '성장의 비약',
};
/** 컨텐츠 고르는 칸에 보여 줄 이름 — 줄바꿈('\n')이 들어 있을 수 있어 `whitespace-pre-line`으로 그린다. 정해 둔 이름이 없으면 short 그대로 */
/** '/'를 줄바꿈이 아니라 글자 그대로 한 줄에 쓰는 이름 */
const LITERAL_LABELS: Record<string, string> = {
  divemap: '사우나/리조트',
};
export const comboLabel = (c: Pick<ComboContent, 'key' | 'short'>): string => LITERAL_LABELS[c.key] ?? (SQUARE_LABELS[c.key] ?? c.short).replace(/\//g, '\n');

/** 노드에 보여 줄 이름 — 컨텐츠 추가 창의 칸 제목(comboLabel)과 같다(줄바꿈 '\n' 포함 — 그리는 쪽이 `whitespace-pre-line`으로 그린다).
 *  단, 노드가 구별해 보여 줘야 하는 것은 제목에 덧붙인다: 몬스터파크는 지역(같은 컨텐츠라도 지역마다 경험치가 다르다),
 *  성장의 비약은 어떤 비약인지(고른 비약의 이름 그대로). 에픽 던전·사냥은 노드가 따로 두 줄(이름·단계/경험치)로 그린다 */
export const comboNodeLabel = (c: Pick<ComboContent, 'key' | 'short'>): string =>
  c.key === MP_KEY ? `몬스터파크\n${c.short.replace(/^몬파 /, '')}`
  : c.key === GROWTH_KEY ? c.short
  : comboLabel(c);

export const EPIC_KEY = 'epic';
export const MP_KEY = 'mp';
export const isParamKey = (key: string) => key === EPIC_KEY || key === MP_KEY;
/** 쌓아 둔 노드의 key가 지금도 있는 컨텐츠인가 — 끝난 이벤트의 키는 걸러 읽는다 */
export const isKnownComboKey = (key: string) => COMBO_BY_KEY.has(key) || isParamKey(key) || key === HUNT_KEY || key === GROWTH_KEY || isBoosterKey(key);

export const HUNT_KEY = 'hunt';
/** 성장의 비약 — 비약 여섯 가지를 한 칸으로 합쳐 두고, 컨텐츠 추가 창 아래에서 무엇인지 고른다(노드의 potion). 막대 그래프에서도 한 줄로 합쳐진다 */
export const GROWTH_KEY = 'growth';
/** 지금 고를 수 있는 비약 — 표를 못 채운(table이 null) 비약은 뺀다 */
export const GROWTH_CHOICES = GROWTH_POTIONS.filter(g => g.table != null);

// ─── 이벤트 한정 부스터류 — 혹한의 폭실리언 결정(~2027-02-17) · 골드리치의 저금통(~2027-01-20) ───
// 1개당 경험치는 캐릭터 레벨이 아니라 '잡고 있는 몹'(몬스터 레벨)으로 정해진다(부스터 탭과 같은 셈법: 몹 경험치 × 배수 × 190).
// 그래서 노드마다 몬스터 레벨을 받고, 레벨이 올라도 1개당 값은 그대로다. 추가 경험치·룬·버닝은 안 받는다('순경험치 N배').
// ⚠ 이벤트가 끝나면 이 블록과 resolveCombo의 BOOSTER_COMBOS 분기, COMBO_PICKER의 EVENT_PICK을 함께 지운다.
export const FRIGID_KEY = 'frigid';
export const GOLDRICH_KEY = 'goldrich';
const BOOSTER_COMBOS: Record<string, { item: BoosterItem; short: string; color: string }> = {
  [FRIGID_KEY]: { item: FRIGID_PUXILLIAN_CRYSTAL, short: '혹한의 폭실리언 결정', color: '#46b3d9' },
  [GOLDRICH_KEY]: { item: GOLDRICH_BANK, short: '골드리치의 저금통', color: '#f0883e' },
};
export const isBoosterKey = (key: string) => key in BOOSTER_COMBOS;
/** 그 부스터류가 상위 몹(플라잉 골드 머니)으로 바뀔 확률 — 상위 몹이 없으면 null */
export const boosterRareChance = (key: string): number | null => BOOSTER_COMBOS[key]?.item.rare?.chance ?? null;

// 이벤트(EVENT 표시가 붙는 것)는 맨 앞에 둔다
const EVENT_PICK: ComboPickerItem[] = Object.entries(BOOSTER_COMBOS).map(([key, c]) => ({ key, short: c.short, icon: c.item.icon, eventPeriod: c.item.eventPeriod }));
export const COMBO_PICKER: readonly ComboPickerItem[] = [
  ...COMBO_CONTENTS.filter(c => c.eventPeriod),
  ...EVENT_PICK,
  ...COMBO_CONTENTS.filter(c => !c.eventPeriod),
  { key: GROWTH_KEY, short: '성장의 비약', icon: GROWTH_POTIONS[0].icon },
  { key: EPIC_KEY, short: '에픽 던전', icon: '앵글러컴퍼니' },
  { key: MP_KEY, short: '몬스터파크', icon: '몬스터파크' },
  { key: HUNT_KEY, short: '사냥', icon: '추가 경험치' },
];

const EPIC_DATA: Record<EpicDungeonZone, Record<number, EpicDungeonData>> = {
  하이마운틴: HAIMOUNTAIN,
  앵글러컴퍼니: ANGLER_COMPANY,
  악몽선경: NIGHTMARE_SANCTUARY,
  '아우룸 레기스': AURUM_REGIS,
};
export const EPIC_STAGES = [0, 1, 2] as const;
export const SUNDAY_TYPES: readonly SundayType[] = ['평일·토', '일요일', '썬데이'];
const SUNDAY_MULT: Record<SundayType, number> = { '평일·토': 1, '일요일': 1.5, '썬데이': 4 };

/** 캐릭터 정보(API)에서 오는 보약 % — 노드에 적힌 값이 없으면(자동) 이 값을 따라간다. 에픽·몬파가 따로다 */
export interface ComboApiBonus { epic: number; mp: number }
export function comboBonusPct(b: Pick<ComboBlock, 'key' | 'bonus'>, api: ComboApiBonus): number {
  if (b.bonus !== undefined && b.bonus !== '') return parseFloat(b.bonus) || 0;
  return b.key === EPIC_KEY ? api.epic : api.mp;
}

export const isEpicZone = (z: unknown): z is EpicDungeonZone => EPIC_DUNGEON_ZONES.some(x => x.zone === z);
export const isMpZone = (z: unknown): z is string => MONSTER_PARK_ZONES.some(x => x.zone === z);

const COMMON_PARAM = { inputUnit: '회', unitsPerInput: 1, expDivisor: 1, overflow: 'carry' } as const;

/** 노드 하나를 계산기에 먹일 컨텐츠로 만든다. 고정 컨텐츠는 그대로, 에픽·몬파는 고른 값으로 표를 만든다.
 *  모르는 키는 null. 지역·단계가 비었거나 낯설면 첫 값으로 돌린다(깨진 저장본이 화면을 죽이지 않게). */
export function resolveCombo(b: Pick<ComboBlock, 'key' | 'zone' | 'stage' | 'bonus' | 'sunday' | 'hunt' | 'mobLevel' | 'rare' | 'potion'>, api: ComboApiBonus): ComboContent | null {
  const fixed = COMBO_BY_KEY.get(b.key);
  if (fixed) return fixed;

  if (b.key === GROWTH_KEY) {
    // 고른 비약의 표로 교환권처럼 먹인다 — 한 개씩 쓰며 레벨업이 이어진다. 비어 있거나 낯선 값이면 첫 비약
    const g = GROWTH_CHOICES.find(x => x.key === b.potion) ?? GROWTH_CHOICES[0];
    if (!g?.table) return null;
    // 색은 비약이 달라도 한 줄로 합쳐지는 막대에서 같아야 해서 하나로 둔다
    return countLike(GROWTH_KEY, g.name, g.short, g.icon, '#c050c0', g.table, 'carry');
  }

  const bc = BOOSTER_COMBOS[b.key];
  if (bc) {
    // 몬스터 레벨은 사용자가 적은 값만 쓴다(캐릭터 정보로 채우지 않는다). 1개당 경험치는 어느 캐릭터 레벨에서나 같다.
    // 비었거나 표 밖이면 0 — '못 씀'으로 나온다(창에서는 넣을 수 없게 막는다)
    const lvl = parseInt(b.mobLevel ?? '');
    const per = boosterExpPerUse(bc.item, MONSTER_EXP[lvl] ?? 0, b.rare === true);
    const table: Record<number, number> = {};
    for (const lv of LEVELS) table[lv] = per;
    return {
      key: b.key, name: `${bc.item.name} · 몹 Lv.${isNaN(lvl) ? '-' : lvl}`, short: bc.short,
      icon: bc.item.icon, color: bc.color, table, inputUnit: '개', unitsPerInput: 1, expDivisor: 1, overflow: 'carry',
      eventPeriod: bc.item.eventPeriod,
    };
  }

  if (b.key === HUNT_KEY) {
    const h = parseHunt(b.hunt);
    // 사냥 한 번이 올린 양을 '고정한 경험치'로 본다 — 놓인 자리가 몇 레벨이든 같은 양이 들어간다(사냥은 변수가 많아 레벨에 따른 차이를 안 따진다).
    // 개수를 세지 않고 통째로 넣는다(lump) — 양이 여러 레벨에 걸쳐도 레벨업을 넘어가며 다 쓴다
    const table: Record<number, number> = {};
    for (const lv of LEVELS) table[lv] = h?.exp ?? 0;   // 0이면 '못 씀'으로 나온다
    return {
      key: HUNT_KEY,
      name: h ? `사냥 · Lv.${h.fromLv} ${h.fromPct.toFixed(2)}% → Lv.${h.toLv} ${h.toPct.toFixed(2)}%` : '사냥',
      short: '사냥',
      icon: '추가 경험치', color: '#c9a227', table,
      inputUnit: '회', unitsPerInput: 1, expDivisor: 1, overflow: 'carry', lump: true,
    };
  }
  const bonus = comboBonusPct(b, api);

  if (b.key === EPIC_KEY) {
    const zone: EpicDungeonZone = isEpicZone(b.zone) ? b.zone : EPIC_DUNGEON_ZONES[0].zone;
    const stage = b.stage === 1 || b.stage === 2 ? b.stage : 0;
    const minLv = EPIC_DUNGEON_ZONES.find(z => z.zone === zone)!.minLevel;
    const data = EPIC_DATA[zone];
    // 보약은 0단계 값에 붙는다(표 화면과 같은 셈법) — 단계가 올라도 보약 몫은 같다
    const table: Record<number, number> = {};
    for (const lv of LEVELS) {
      const d = data[lv];
      if (lv < minLv || !d) continue;
      const base = stage === 0 ? d.stage0 : stage === 1 ? d.stage1 : d.stage2;
      table[lv] = base + Math.round(d.stage0 * bonus / 100);
    }
    const label = epicZoneShortLabel(zone);
    return {
      key: EPIC_KEY, name: `에픽 던전 · ${zone} ${stage}단계`, short: `${label} ${stage}단계`,
      icon: zone, color: '#d4537e', table, ...COMMON_PARAM,
    };
  }

  if (b.key === MP_KEY) {
    const zone = isMpZone(b.zone) ? b.zone : MONSTER_PARK_ZONES[0].zone;
    const sunday: SundayType = b.sunday && SUNDAY_MULT[b.sunday] ? b.sunday : '평일·토';
    const minLv = MONSTER_PARK_ZONES.find(z => z.zone === zone)!.minLevel;
    // 1회 경험치는 캐릭터 레벨과 무관하다(몬파 시뮬레이터와 같은 셈법: 보약과 요일 몫을 더해 한 번에 곱한다)
    const perRun = Math.round(MONSTER_PARK_EXP[zone] * (1 + (bonus + (SUNDAY_MULT[sunday] - 1) * 100) / 100));
    const table: Record<number, number> = {};
    for (const lv of LEVELS) if (lv >= minLv) table[lv] = perRun;
    return {
      key: MP_KEY, name: `몬스터파크 · ${zone}${sunday === '평일·토' ? '' : ' ' + sunday}`,
      // 요일은 노드의 수량 줄 왼쪽에 따로 보여 준다 — 이름에 또 붙이면 두 줄에 걸쳐 좁은 칸에서 3줄이 된다
      short: `몬파 ${zone}`,
      icon: '몬스터파크', color: '#639922', table, ...COMMON_PARAM,
    };
  }
  return null;
}

// ─── 사냥 — 사용자가 시작·도달 레벨과 경험치를 직접 적는다 ─────────────────────────────────────

export interface HuntRange { fromLv: number; fromPct: number; toLv: number; toPct: number; exp: number }

/** 입력칸의 글자 → 사냥 구간. 올린 경험치(exp)는 그 레벨들의 경험치통으로 센 절대값이다
 *  (시작 진행도를 뺀 시작 레벨 남은 몫 + 사이 레벨 통째 + 도달 레벨 진행도). 앞뒤가 맞지 않으면 null.
 *  버닝 BEYOND MAX가 켜진 채 넣은 사냥(h.beyond)은 레벨업 한 번에 2레벨씩 오르므로 건너뛴 레벨의 경험치통은 세지 않는다 —
 *  282 20% → 284라면 282의 남은 몫만 더하고 283은 지나친다. 건너뛴 레벨(283)을 목표로 적으면 닿을 수 없는 자리라 null */
export function parseHunt(h: ComboBlock['hunt'] | undefined): HuntRange | null {
  if (!h) return null;
  const fromLv = parseInt(h.fromLv), toLv = parseInt(h.toLv);
  const fromPct = h.fromPct === '' ? 0 : parseFloat(h.fromPct);
  const toPct = h.toPct === '' ? 0 : parseFloat(h.toPct);
  if ([fromLv, toLv, fromPct, toPct].some(n => isNaN(n))) return null;
  if (fromPct < 0 || fromPct > 100 || toPct < 0 || toPct > 100) return null;
  if (toLv === MAX_LEVEL && toPct > 0) return null;      // 만렙은 경험치 칸이 없다 — 350은 0%만
  if (toLv * 100 + toPct <= fromLv * 100 + fromPct) return null;
  const reqFrom = LEVEL_EXP[fromLv]?.required, reqTo = LEVEL_EXP[toLv]?.required;
  if (!reqFrom || !reqTo) return null;
  let exp = -(fromPct / 100) * reqFrom + (toPct / 100) * reqTo;
  let lv = fromLv;
  while (lv < toLv) {
    const r = LEVEL_EXP[lv]?.required;
    if (!r) return null;
    exp += r;
    lv += h.beyond && lv < BEYOND_MAX_LEVEL ? 2 : 1;   // simMath의 beyondJump와 같은 규칙
  }
  if (lv !== toLv) return null;                          // 버닝으로 건너뛴 레벨 — 거기서는 경험치를 쌓을 수 없다
  return exp > 0 ? { fromLv, fromPct, toLv, toPct, exp } : null;
}

// ─── 레벨 구간별 효율(배수) 안내 ─────────────────────────────────────────────────────────────

export interface ComboTier { range: string; mult: string }

/** 레벨 구간별로 입장권 하나의 효율이 첫 구간의 몇 배인지 — 표(농장 경험치 ÷ 동렙몹 경험치)가 바뀌는 곳에서 구간을 나눈다.
 *  표에서 읽으므로 따로 적어 둔 숫자와 어긋날 일이 없다. 표의 상한(값이 더 안 오르는 레벨)까지만 본다.
 *  구간이 하나뿐이면 보여 줄 게 없어 null */
export function comboTiers(c: ComboContent): ComboTier[] | null {
  if (!c.tiered) return null;
  const lvs = Object.keys(c.table).map(Number).sort((a, b) => a - b);
  const min = lvs[0];
  // 상한 — 이 레벨 위로는 값이 전부 같다(마지막으로 값이 오른 레벨)
  let cap = min;
  for (const lv of lvs) if (lv > min && c.table[lv] > c.table[lv - 1]) cap = lv;
  const ratio = (lv: number) => c.table[lv] / (mobExpFor(lv) ?? NaN);
  const tiers: { from: number; r: number }[] = [];
  for (let lv = min; lv <= cap; lv++) {
    const r = ratio(lv);
    if (isNaN(r)) continue;
    const last = tiers[tiers.length - 1];
    // 같은 구간이면 배수가 같다(정수 곱이라 오차는 1e-6 안)
    if (!last || Math.abs(r / last.r - 1) > 1e-6) tiers.push({ from: lv, r });
  }
  if (tiers.length < 2) return null;
  return tiers.map((t, i) => {
    const to = i + 1 < tiers.length ? tiers[i + 1].from - 1 : cap;
    return { range: `Lv.${t.from}~${to}`, mult: `${+(t.r / tiers[0].r).toFixed(2)}배` };
  });
}
