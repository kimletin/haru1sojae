// 추가 경험치 획득량을 만드는 항목들 — '정보 수정'의 이중 모달이 이 표를 그린다.
//
// ⚠️ 수치(%)는 여기 한 곳에만 둔다. lib/calculator.ts의 효율표 행도 같은 값을 쓰므로
//    한쪽만 고치면 모달 합계와 효율표가 조용히 어긋난다.
// ⚠️ todo: true 는 아직 실제 %를 확인하지 못한 항목이다. 0으로 두면 합계에 안 잡히고,
//    모달에서 '?' 뱃지가 붙는다. 값을 받으면 pct만 채우고 todo를 지우면 된다.

/** 항목마다 입력 방식이 다르다 */
export type DopingInput =
  /** 체크 한 번에 고정 % */
  | { input: 'check'; pct: number }
  /** 적은 숫자가 곧 % (사람마다 달라 고정값이 없는 것들) */
  | { input: 'percent' }
  /** 레벨을 적으면 표에서 %를 찾는다 (index = 레벨) */
  | { input: 'level'; pctByLevel: readonly number[] };

export type DopingItem = {
  /** 저장 키 — 바꾸면 사용자가 저장해 둔 선택이 날아간다 */
  key: string;
  name: string;
  /** 좁은 칸에서 쓰는 짧은 이름 */
  short?: string;
  /** assetSlug에 등록된 이름. 없으면 글자만 보여준다 */
  icon?: string;
  /** 수치 미확인 */
  todo?: boolean;
} & DopingInput;

/** 점선으로 묶이는 한 덩어리 */
export interface DopingBox {
  /** 택1 묶음 — 하나를 켜면 같은 묶음의 나머지가 꺼진다 */
  pickOne?: boolean;
  /** 이 key가 켜져 있으면 같은 묶음의 나머지를 못 쓰게 막는다(합계에서도 뺀다).
   *  챌린저스 월드에는 유니온·링크가 없어 그 네 항목이 성립하지 않는다. */
  blockedBy?: string;
  items: DopingItem[];
}

/** 한 줄 — 묶음을 여럿 담을 수 있다 (쿠폰 택1 옆에 축비 택1이 오는 식) */
export type DopingRow = readonly DopingBox[];

export interface DopingGroup {
  label: string;
  rows: readonly DopingRow[];
}

// n배 쿠폰은 '전체 배수'라 추가분은 (n - 1)배다.
// 3배 → +200%, 4배 → +300%가 기존 효율표 수치와 맞아 5배도 같은 규칙으로 뒀다.
const coupon = (mult: number, key: string, icon?: string): DopingItem => ({
  key, name: `${mult}배 쿠폰`, icon, input: 'check', pct: (mult - 1) * 100,
});

export const EXP_DOPING: readonly DopingGroup[] = [
  {
    label: '패시브/스킬',
    rows: [
      [{
        blockedBy: 'challengers',
        items: [
          { key: 'challengers',  name: '챌린저스',        icon: '챌린저스',       input: 'percent' },
          { key: 'mercedesLink', name: '메르 링크',       icon: '메르 링크',      input: 'percent' },
          { key: 'zeroUnion',    name: '제로 유니온',     icon: '제로 유니온',    input: 'percent' },
          { key: 'unionPlace',   name: '유니온 배치 효과', short: '유니온 배치', icon: '유니온 배치 효과', input: 'percent' },
          { key: 'unionArtifact',name: '유니온 아티팩트',  short: '아티팩트',   icon: '유니온 아티팩트', input: 'percent' },
        ],
      }],
      [{
        items: [
          { key: 'holySymbol',   name: '홀리 심볼',        icon: '홀리 심볼',   input: 'percent' },
          { key: 'solJanus',     name: '솔 야누스',        icon: '솔 야누스',   input: 'percent' },
          { key: 'loadedDice',   name: '로디드 다이스',    icon: '로디드 다이스', input: 'percent' },
          { key: 'hyperStat',    name: '하이퍼스탯',       icon: '하이퍼스탯',  input: 'percent' },
          { key: 'grandAuthentic', name: '그랜드 어센틱 심볼', short: '그랜드 어센틱', icon: '그랜드 어센틱 심볼', input: 'percent' },
          { key: 'authentic',    name: '어센틱 심볼',      short: '어센틱',    icon: '어센틱 심볼', input: 'percent' },
          { key: 'boyak',        name: '보약',             icon: '보약',       input: 'percent' },
        ],
      }],
    ],
  },
  {
    label: '도핑',
    rows: [
      [{
        pickOne: true,
        items: [
          coupon(3, 'coupon3', '경험치 3배 쿠폰'),
          coupon(4, 'coupon4', '경험치 4배 쿠폰'),
          coupon(5, 'coupon5', '경험치 5배 쿠폰'),
        ],
      }, {
        pickOne: true,
        items: [
          { key: 'extraExp50', name: '추가 경험치 50%', short: '추경 50%', icon: '추가 경험치 50%', input: 'check', pct: 50 },
          { key: 'extraExp70', name: '추가 경험치 70%', short: '추경 70%', icon: '추가 경험치 70%', input: 'check', pct: 70 },
        ],
      }],
      [{
        pickOne: true,
        items: [
          { key: 'chukbiSmall', name: '소경축비', icon: '소경축비', input: 'check', pct: 10 },
          { key: 'chukbiLarge', name: '고농축비', icon: '고농축비', input: 'check', pct: 20 },
        ],
      }, {
        items: [
          { key: 'vipCoupon',  name: 'VIP 경험치 쿠폰', short: 'VIP 쿠폰', icon: 'VIP 경험치 쿠폰', input: 'check', pct: 15 },
          { key: 'extremeGold',name: '익스트림 골드',    icon: '익스트림 골드', input: 'check', pct: 10 },
          { key: 'azmoth',     name: '아즈모스 영약',    icon: '아즈모스 영약', input: 'check', pct: 20 },
          // 종류마다 %가 달라 체크로는 못 담는다 — 숫자로 받는다
          { key: 'championBlessing', name: '챔피언의 가호', icon: '챔피언의 가호', input: 'percent' },
        ],
      }],
    ],
  },
  {
    label: '기타',
    rows: [
      [{
        items: [
          // 칭호·정펜·혈반·부스트링은 종류마다 %가 달라(일반 / MVP 블랙 / BLACK SPELL 등)
          // 체크로는 못 담는다 — 전부 숫자로 받고 API가 읽어 채운다
          { key: 'title',     name: '칭호',            icon: '부티크 사냥 칭호', input: 'percent' },
          { key: 'jeongpen',  name: '정령의 펜던트',    short: '정펜',   icon: '정령의 펜던트', input: 'percent' },
          { key: 'bloodRing', name: '혈맹의 반지',      short: '혈반',   icon: '혈맹의 반지',   input: 'percent' },
          { key: 'boostRing', name: 'EXP 부스트 링',    short: '부스트링', icon: '경험치 부스트링', input: 'percent' },
          { key: 'pcRoom',    name: 'PC방',            icon: 'PC방',    input: 'percent' },
        ],
      }],
    ],
  },
];

/** key → 항목 (합계 계산과 택1 처리에 쓴다) */
export const DOPING_BY_KEY: ReadonlyMap<string, DopingItem> = new Map(
  EXP_DOPING.flatMap(g => g.rows.flatMap(row => row.flatMap(box => box.items.map(it => [it.key, it] as const)))),
);

/** blockedBy에 막혀 못 쓰는 항목인지 (모달이 흐리게 그릴 때도 쓴다) */
export function isBlocked(box: DopingBox, key: string, selection: Record<string, number> | undefined): boolean {
  return !!box.blockedBy && key !== box.blockedBy && (selection?.[box.blockedBy] ?? 0) > 0;
}

/** 선택 상태 → 추가 경험치 획득량 합계(%).
 *  check는 0/1, percent는 적은 숫자 그대로, level은 레벨을 표에서 찾는다.
 *  ⚠️ selection을 그냥 훑지 않고 구조를 돈다 — blockedBy로 막힌 항목은 값이 남아 있어도 빼야 한다. */
export function sumExpDoping(selection: Record<string, number> | undefined): number {
  if (!selection) return 0;
  let sum = 0;
  for (const group of EXP_DOPING) for (const row of group.rows) for (const box of row) {
    for (const item of box.items) {
      const raw = selection[item.key] ?? 0;
      if (!raw || isBlocked(box, item.key, selection)) continue;
      if (item.input === 'check') sum += item.pct;
      else if (item.input === 'percent') sum += raw;
      else sum += item.pctByLevel[raw] ?? 0;
    }
  }
  return sum;
}

/** 챌린저스 월드인지 — 월드 이름에 '챌린저스'가 들어가면 그 효과가 기본으로 붙는다 */
export function isChallengersWorld(world: string | null | undefined): boolean {
  return !!world && world.includes('챌린저스');
}
export const CHALLENGERS_KEY = 'challengers';
/** 챌린저스 월드 버프 % — 월드 이름으로 판정해 자동으로 채운다 */
export const CHALLENGERS_PCT = 50;

/** 로디드 다이스를 쓸 수 있는 해적 직업군. 전직 차수가 이름에 안 붙어 그대로 비교하면 된다.
 *  ⚠️ API의 character_class는 '제로'·'은월'처럼 짧은 이름이라 공백을 지워 비교한다. */
const PIRATE_CLASSES = new Set([
  '메카닉', '바이퍼', '스트라이커', '아크', '엔젤릭버스터', '은월', '제논', '캐논마스터', '캡틴',
]);
/** 로디드 다이스 % — 해적군이면 자동으로 채운다 */
export const LOADED_DICE_PCT = 30;
export const LOADED_DICE_KEY = 'loadedDice';
export function isPirateClass(charClass: string | null | undefined): boolean {
  return !!charClass && PIRATE_CLASSES.has(charClass.replace(/\s+/g, ''));
}

/** 모달이 자동으로 채우는 값 — 도핑 key → %.
 *  ⚠️ CharMeta는 localStorage에 그대로 쌓여 필드가 평평한데, 모달은 key로 찾는 편이 낫다.
 *     그 변환을 여기 한 곳에서만 한다 — 항목이 늘 때 컴포넌트 세 개를 고치지 않으려고. */
export type ExpBonusAuto = Record<string, number>;

/** API가 읽어 온 값들. 필드 이름이 아니라 '모달의 어느 칸인지'로 묶는다. */
export interface ExpBonusSource {
  world?: string | null;
  charClass?: string | null;
  /** 보약의 '획득 경험치 n% 증가' 합계 */
  huntExpBonus?: number | null;
  /** 링크 스킬 '엘프의 축복' */
  linkExpBonus?: number | null;
  holySymbolBonus?: number | null;
  solJanusBonus?: number | null;
  /** 유니온 공격대원 효과(제로 유니온) */
  unionRaiderExpBonus?: number | null;
  /** 유니온 배치 효과 프리셋 중 최대 */
  unionPlaceExpBonus?: number | null;
  unionArtifactExpBonus?: number | null;
  hyperStatExpBonus?: number | null;
  grandAuthenticExpBonus?: number | null;
  authenticExpBonus?: number | null;
  titleExpBonus?: number | null;
  pendantExpBonus?: number | null;
  bloodRingExpBonus?: number | null;
  boostRingExpBonus?: number | null;
}

/** API 칸 → 어느 응답 필드에서 오는지. 이 표가 '저장하지 않는 칸' 목록의 근거이기도 하다. */
const AUTO_SOURCES = [
  ['boyak',          'huntExpBonus'],
  ['mercedesLink',   'linkExpBonus'],
  ['holySymbol',     'holySymbolBonus'],
  ['solJanus',       'solJanusBonus'],
  ['zeroUnion',      'unionRaiderExpBonus'],
  ['unionPlace',     'unionPlaceExpBonus'],
  ['unionArtifact',  'unionArtifactExpBonus'],
  ['hyperStat',      'hyperStatExpBonus'],
  ['grandAuthentic', 'grandAuthenticExpBonus'],
  ['authentic',      'authenticExpBonus'],
  ['title',          'titleExpBonus'],
  ['jeongpen',       'pendantExpBonus'],
  ['bloodRing',      'bloodRingExpBonus'],
  ['boostRing',      'boostRingExpBonus'],
] as const satisfies readonly (readonly [string, keyof ExpBonusSource])[];

/** API에서 읽어 오는 칸들 — localStorage에 저장하지 않는다.
 *  저장해 두면 심볼을 키우거나 칭호를 바꿨을 때 옛 값이 남아 '따로 갱신'이 필요해진다.
 *  매번 API에서 받으면 낡을 일 자체가 없어 캐릭터 갱신(1분 쿨다운) 하나로 끝난다. */
export const AUTO_KEYS: ReadonlySet<string> = new Set<string>([
  CHALLENGERS_KEY, LOADED_DICE_KEY, ...AUTO_SOURCES.map(([key]) => key),
]);

/** 저장할 칸만 남긴다 — 소모품(도핑)·PC방, 그리고 사용자가 API 값과 다르게 고친 칸.
 *
 *  API 칸을 무조건 버리면 손으로 고친 값이 적용 직후 사라진다(저장이 안 돼 다음 계산에서
 *  API 값으로 되돌아간다). 그래서 'API가 말한 값과 같은 칸'만 안 저장한다 —
 *  그 칸은 계속 API를 따라가고, 고친 칸은 고친 대로 남는다.
 *  다시 API를 따르게 하려면 그 칸을 API 값으로 되돌리거나 '초기화'를 누르면 된다. */
export function pickStoredDoping(selection: Record<string, number>, auto: ExpBonusAuto = {}): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, v] of Object.entries(selection)) {
    // auto에 없는 칸은 API가 0으로 읽었거나 못 읽은 것 — 0과 비교하면 된다
    if (!AUTO_KEYS.has(key) || v !== (auto[key] ?? 0)) out[key] = v;
  }
  return out;
}

/** 저장해 둔 선택 + API가 읽은 값 + 기본 소모품을 합쳐 실제로 쓰는 선택을 만든다.
 *  ⚠️ 순서가 중요하다 — 저장값이 가장 세다(익스트림 골드를 끈 0도, 손으로 고친 홀리 심볼도).
 *     손대지 않은 API 칸은 stored에 없으므로(pickStoredDoping) 늘 최신값이 그대로 들어간다. */
export function mergeDoping(stored: Record<string, number> | undefined, auto: ExpBonusAuto): Record<string, number> {
  return { ...DOPING_DEFAULTS, ...auto, ...stored };
}

/** API에서 읽은 값들을 모달 칸(key)에 맞춰 늘어놓는다. 0이나 null인 칸은 넣지 않는다 —
 *  '안 쓴다'와 '못 읽었다'를 구별할 수 없어서, 못 읽은 칸은 사용자가 적게 둔다. */
export function expBonusAuto(src: ExpBonusSource | null | undefined): ExpBonusAuto {
  if (!src) return {};
  const out: ExpBonusAuto = {};
  if (isChallengersWorld(src.world)) out[CHALLENGERS_KEY] = CHALLENGERS_PCT;
  if (isPirateClass(src.charClass)) out[LOADED_DICE_KEY] = LOADED_DICE_PCT;
  for (const [key, field] of AUTO_SOURCES) {
    const pct = src[field];
    if (pct) out[key] = pct;
  }
  return out;
}

/** 캐릭터를 처음 추가할 때 켜 두는 소모품 — 대부분 이 조합으로 사냥한다.
 *  체크 항목이라 값은 1(켬)이고, %는 항목 정의(pct)에서 가져온다.
 *  ⚠️ API로는 알 수 없는 것들이다(소모품은 어느 엔드포인트에도 안 나온다) — 그래서 기본값으로 둔다.
 *     저장값(pickStoredDoping)이 있으면 그쪽이 이긴다. */
export const DOPING_DEFAULTS: Readonly<Record<string, number>> = {
  coupon3: 1,      // 경험치 3배 쿠폰 200%
  extraExp50: 1,   // 추가 경험치 50%
  chukbiSmall: 1,  // 소경축비 10%
  vipCoupon: 1,    // VIP 경험치 쿠폰 15%
  extremeGold: 1,  // 익스트림 골드 10%
};

/** 아직 %를 모르는 항목들 — 값을 받으면 여기 뜨는 게 없어진다 */
export const DOPING_TODO = [...DOPING_BY_KEY.values()].filter(it => it.todo).map(it => it.name);
