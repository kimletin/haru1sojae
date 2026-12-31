import type { InputValues } from '@/types';
import { DOPING_DEFAULTS, sumExpDoping } from '@/data/expDoping';

/** 새 캐릭터 슬롯의 기본 입력값. 캐릭터 정보 모달의 '초기화'도 이 값으로 되돌린다.
 *  (시세·가격은 운영하면서 갱신하므로, 0으로 비우는 대신 최신 기준값으로 돌아가는 편이 쓸모 있다)
 *  시세·가격 마지막 갱신: 2026-12-14 */
export const DEFAULT_INPUTS: InputValues = {
  waterBottleRate: 1550,
  mesoMarketRate: 2300,
  charLevel: 260,
  monsterLevel: 260,
  dailySessions: 10,
  mobCount: 34,
  huntingRegion: '세르니움',
  huntingGround: '해변 암석 지대 1',
  huntingMobs: [{ level: 260, count: 34 }],
  boosterMonsterLevel: 260,
  booster30min: 3,
  booster1day: 6,
  // 기본 소모품만 켠 상태(285%). 캐릭터 정보 창이 열리면 여기에 API가 읽은 값이 더해진다.
  // 둘은 늘 같은 것을 가리킨다 — expDoping이 '무엇을 켰나', expBonus가 '합쳐서 몇 %'다.
  // (expDoping을 비워 두면 '아직 안 정했다'와 '전부 껐다'가 구별되지 않는다)
  expDoping: { ...DOPING_DEFAULTS },
  expBonus: sumExpDoping(DOPING_DEFAULTS),
  masterLabelCount: 0,
  masterLabelCost: 0,
  price50: 100_000,
  price70: 4_500_000,
  price3x: 150_000_000,
  price4x: 250_000_000,
  priceSmallBooster: 1_400_000,
  priceLargeBooster: 5_500_000,
  priceHunterTitle: 2_000_000_000,
  priceBloodRingMeso: 300_000_000,
  priceBoostringMeso: 300_000_000,
  priceJungpenMeso: 1_000_000_000,
  priceGoldrichBank: 10_000_000,
  jungpenDays: 90,
  epicDungeonZone: '하이마운틴',
  monsterParkZone: '세르니움',
  limitTrainingStage: 7,
  limitTrainingWeekly: 7,  // 동력석은 매일 1개 무료라 보통 주 7회(하루 1회)는 한다
  // 보통 룬을 밟고 쓴다 — 평소 일반 룬이 +100%다(이벤트 기간엔 사용자가 직접 올려 적는다)
  runePct: 100,
  burningPct: 0,
  boosterRate: 0.5,
};

/** 초기화가 건드리지 않는 필드 — 캐릭터 본인의 값이라 유지한다 */
export const RESET_KEEP_KEYS = ['charLevel'] as const;
