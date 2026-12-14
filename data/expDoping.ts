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
        items: [
          { key: 'challengers',  name: '챌린저스',        icon: '챌린저스',       input: 'check', pct: 0, todo: true },
          { key: 'mercedesLink', name: '메르 링크',       icon: '메르 링크',      input: 'level', pctByLevel: [], todo: true },
          { key: 'zeroUnion',    name: '제로 유니온',     icon: '제로 유니온',    input: 'level', pctByLevel: [], todo: true },
          { key: 'unionPlace',   name: '유니온 배치 효과', short: '유니온 배치', icon: '유니온 배치 효과', input: 'percent' },
          { key: 'unionArtifact',name: '유니온 아티팩트',  short: '아티팩트',   icon: '유니온 아티팩트', input: 'percent' },
        ],
      }],
      [{
        items: [
          { key: 'holySymbol',   name: '홀리 심볼',        icon: '홀리 심볼',   input: 'percent' },
          { key: 'solJanus',     name: '솔 야누스',        icon: '솔 야누스',   input: 'percent' },
          { key: 'hyperStat',    name: '하이퍼스탯',       icon: '하이퍼스탯',  input: 'percent' },
          { key: 'grandAuthentic', name: '그랜드 어센틱 심볼', short: '그랜드 어센틱', icon: '그랜드 어센틱 심볼', input: 'percent' },
          { key: 'authentic',    name: '어센틱 심볼',      short: '어센틱',    icon: '어센틱 심볼', input: 'percent' },
          { key: 'boyak',        name: '보약',             icon: '보약',       input: 'percent' },
        ],
      }],
      [{
        items: [
          { key: 'loadedDice',   name: '로디드 다이스',    short: '로디드',    icon: '로디드 다이스', input: 'check', pct: 0, todo: true },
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
          { key: 'chukbiSmall', name: '소경축비', icon: '소경축비', input: 'check', pct: 10 },
          { key: 'chukbiLarge', name: '고농축비', icon: '고농축비', input: 'check', pct: 20 },
        ],
      }],
      [{
        items: [
          { key: 'extraExp50', name: '추가 경험치 50%', short: '추경 50%', icon: '추가 경험치 50%', input: 'check', pct: 50 },
          { key: 'extraExp70', name: '추가 경험치 70%', short: '추경 70%', icon: '추가 경험치 70%', input: 'check', pct: 70 },
          { key: 'vipCoupon',  name: 'VIP 경험치 쿠폰', short: 'VIP 쿠폰', icon: 'VIP 경험치 쿠폰', input: 'check', pct: 15 },
          { key: 'extremeGold',name: '익스트림 골드',    icon: '익스트림 골드', input: 'check', pct: 10 },
          { key: 'azmoth',     name: '아즈모스 영약',    icon: '아즈모스 영약', input: 'check', pct: 20 },
        ],
      }],
    ],
  },
  {
    label: '특수효과',
    rows: [
      [{
        items: [
          // 칭호는 종류마다 %가 달라 숫자로 받는다 (부티크 사냥 칭호 = 100%)
          { key: 'title',     name: '칭호',            icon: '부티크 사냥 칭호', input: 'percent' },
          { key: 'jeongpen',  name: '정령의 펜던트',    short: '정펜',   icon: '정령의 펜던트', input: 'check', pct: 30 },
          { key: 'bloodRing', name: '혈맹의 반지',      short: '혈맹',   icon: '혈맹의 반지',   input: 'check', pct: 10 },
          { key: 'boostRing', name: 'EXP 부스트 링',    short: '부스트링', icon: '경험치 부스트링', input: 'check', pct: 15 },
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

/** 선택 상태 → 추가 경험치 획득량 합계(%).
 *  check는 0/1, percent는 적은 숫자 그대로, level은 레벨을 표에서 찾는다. */
export function sumExpDoping(selection: Record<string, number> | undefined): number {
  if (!selection) return 0;
  let sum = 0;
  for (const [key, raw] of Object.entries(selection)) {
    const item = DOPING_BY_KEY.get(key);
    if (!item || !raw) continue;
    if (item.input === 'check') sum += item.pct;
    else if (item.input === 'percent') sum += raw;
    else sum += item.pctByLevel[raw] ?? 0;
  }
  return sum;
}

/** 아직 %를 모르는 항목들 — 값을 받으면 여기 뜨는 게 없어진다 */
export const DOPING_TODO = [...DOPING_BY_KEY.values()].filter(it => it.todo).map(it => it.name);
