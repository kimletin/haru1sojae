export type EpicDungeonZone = '하이마운틴' | '앵글러컴퍼니' | '악몽선경' | '아우룸 레기스';
export type SundayType = '평일·토' | '일요일' | '썬데이';

export interface MobGroup {
  level: number;
  count: number;
}

/** 종합 계산기(캘린더)에 넣은 노드 하나. 날짜별로 종합 계산기 슬롯에 브라우저 저장한다(data/comboCalendar.ts).
 *  같은 컨텐츠를 두 번 넣을 수 있어 id로 가른다. amount는 입력칸에 적은 글자 그대로('12.5' · '5000') */
export interface ComboBlock {
  id: number;
  key: string;
  amount: string;
  /** 에픽 던전·몬스터파크 노드만 — 고른 지역 */
  zone?: string;
  /** 에픽 던전 노드만 — 0·1·2단계 */
  stage?: number;
  /** 에픽 던전·몬스터파크 노드만 — 보약 %. 빈 문자열(또는 없음)이면 '자동' = 지금 API 값을 따라간다 */
  bonus?: string;
  /** 몬스터파크 노드만 — 요일 */
  sunday?: SundayType;
  /** 사냥 노드만 — 사냥으로 올린 구간(시작·도달 레벨과 경험치 %). 입력칸에 적은 글자 그대로 */
  hunt?: { fromLv: string; fromPct: string; toLv: string; toPct: string; beyond?: boolean };
  /** 혹한의 폭실리언 결정·골드리치의 저금통 노드만 — 잡는 몹의 레벨(사용자가 적은 값) */
  mobLevel?: string;
  /** 골드리치의 저금통 노드만 — 플라잉 골드 머니로 바뀐 저금통인가 */
  rare?: boolean;
  /** 성장의 비약 노드만 — 고른 비약(data/growthPotion.ts의 key) */
  potion?: string;
}

export interface InputValues {
  waterBottleRate: number;      // 물통 시세
  mesoMarketRate: number;       // 메소마켓 시세
  charLevel: number;            // 캐릭터 레벨
  monsterLevel: number;         // 몬스터 레벨 (단일 레벨 or 대표 레벨)
  dailySessions: number;        // 하루 소재 횟수
  mobCount: number;             // 젠당 마릿수 (합계)
  huntingRegion: string;        // 선택된 지역
  huntingGround: string;        // 선택된 사냥터
  huntingMobs: MobGroup[];      // 사냥터 몹 구성 (혼합 레벨 대응)
  boosterMonsterLevel: number;  // 부스터 몹 경험치 기준 레벨
  booster30min: number;         // 황금태엽/VIP/헥사 부스터 (30분 내)
  booster1day: number;          // 황금태엽/VIP/헥사 부스터 (1일 평균)
  /** 추가 경험치 획득량 (%). 한계 수련 배율이 '기본 + 아이템·버프 증가분'에 곱해져서 다시 쓰인다.
   *  부스터류 BM 아이템(모멘텀 패스 · 수상한 돋보기)이 2026-11-18 판매 종료돼 한동안 쓰는 데가
   *  없었다 — 그 상품이 다시 나오면 getVipBoosterExp에도 getExpBonusMult를 걸면 된다. */
  expBonus: number;
  /** 추가 경험치 획득량을 어떻게 만들었는지 (data/expDoping.ts의 key → 체크는 0/1, 나머지는 적은 숫자).
   *  expBonus는 이 선택의 합계지만, 모달을 안 쓰고 직접 적을 수도 있어 둘을 따로 들고 있는다. */
  expDoping: Record<string, number>;
  masterLabelCount: number;     // 마스터라벨 부위 수 (0~5, 성장 플러스 배율 결정). 추가 시 실착값으로 채우고 이후엔 사용자가 직접 관리
  masterLabelCost: number;      // 성장 플러스 가격에 함께 얹을 마스터라벨 값 (메소, 선택 입력). 0이면 성장 플러스 값만 계산
  price50: number;              // 추가경험치 50% 가격
  price70: number;              // 추가경험치 70% 가격
  price3x: number;              // 3배 쿠폰
  price4x: number;              // 4배 쿠폰
  priceSmallBooster: number;    // 소경축비
  priceLargeBooster: number;    // 고농축비
  priceHunterTitle: number;     // 사냥 칭호 (30일)
  priceBloodRingMeso: number;   // 혈맹의 반지 (메소)
  priceBoostringMeso: number;   // 부스트링 (메소)
  priceJungpenMeso: number;     // 정펜 (메소) — 입력한 기간(jungpenDays) 기준 가격
  priceGoldrichBank: number;    // 골드리치의 저금통 1개 가격 (메소) — 이벤트 한정(~2027-01-20)
  jungpenDays: 30 | 90;         // 정펜 기간 선택. 90일이면 가격을 1/3로 환산해 30일 기준으로 맞춘다
  epicDungeonZone: EpicDungeonZone;
  monsterParkZone: string;      // 선택된 몬스터파크 지역
  /** 한계 수련 단계 (1~7). 단계가 높을수록 최종 데미지가 깎이는 대신 사냥 경험치 배율이 오른다.
   *  최종 데미지 감소는 '같은 마릿수를 잡는 데 걸리는 시간'만 늘리고 경험치 총량은 그대로라
   *  시간 축이 없는 이 계산기에는 들어가지 않는다 — 표에서는 늘 7단계가 제일 좋게 나온다. */
  limitTrainingStage: number;
  /** 주 평균 한계 수련 횟수(회, 0~57). 30일 도핑·성장 플러스 계산에서 7로 나눠 하루치로 쓴다.
   *  일 평균으로 받다가 소수가 애매해 주 단위로 바꿨다(2026-12-31) */
  limitTrainingWeekly: number;
  /** 부스터를 쓸 때 밟고 있는 룬의 추가 경험치 % — 부스터 경험치에만 더해진다.
   *  단계 선택이 아니라 숫자인 이유는 이벤트로 룬 경험치가 늘어나는 기간이 있기 때문이다
   *  (기본 100 = 평소의 일반 룬). 구 필드 runeStage는 PageClient.loadPresets가 옮겨 준다. */
  runePct: number;
  burningPct: number;          // 버닝 필드 추가 경험치 % — 룬과 같은 칸에 더해진다
  boosterRate: number;          // 보약
}

export interface CharMeta {
  ocid: string | null;
  image: string | null;
  imageUpdatedAt: number | null;
  guild: string | null;
  class: string | null;
  world: string | null;
  dateCreate: string | null;    // 캐릭터 생성일 (Nexon character_date_create)
  monsterParkBonus: number | null;
  epicDungeonBonus: number | null;
  monsterParkBonuses: { name: string; pct: number; icon: string | null }[] | null;
  epicDungeonBonuses: { name: string; pct: number; icon: string | null }[] | null;
  treasureBonus: number | null;
  treasureBonuses: { name: string; pct: number; icon: string | null }[] | null;
  /** 보약의 '획득 경험치 n% 증가' 합계 — 추가 경험치 모달의 '보약' 칸을 자동으로 채운다 */
  huntExpBonus: number | null;
  huntExpBonuses: { name: string; pct: number; icon: string | null }[] | null;
  /** 유니온 공격대원 효과의 '경험치 획득량 n% 증가' — 모달의 '제로 유니온' 칸 */
  unionRaiderExpBonus: number | null;
  /** 유니온 배치 효과 프리셋 중 '획득 경험치 n% 증가'가 가장 큰 값 — 모달의 '유니온 배치 효과' 칸 */
  unionPlaceExpBonus: number | null;
  /** 유니온 아티팩트의 '추가 경험치 획득 n% 증가' — 모달의 '유니온 아티팩트' 칸 */
  unionArtifactExpBonus: number | null;
  /** 하이퍼스탯 '획득 경험치' 프리셋 중 최대 — 모달의 '하이퍼스탯' 칸 */
  hyperStatExpBonus: number | null;
  /** 링크 스킬 '엘프의 축복'의 경험치 획득량 % — 모달의 '메르 링크' 칸 */
  linkExpBonus: number | null;
  /** 홀리 심볼 계열의 경험치 획득량 % — 모달의 '홀리 심볼' 칸 */
  holySymbolBonus: number | null;
  /** 솔 야누스의 경험치 획득량 % — 모달의 '솔 야누스' 칸 */
  solJanusBonus: number | null;
  /** 마스터라벨 성장 플러스 % — 모달의 '성장 플러스' 칸 */
  masterLabelExpBonus: number | null;
  /** 그랜드 어센틱 심볼 symbol_exp_rate 합계 — 모달의 '그랜드 어센틱 심볼' 칸 */
  grandAuthenticExpBonus: number | null;
  /** 성장 레벨 11 이상 어센틱 심볼 개당 10% 합계 — 모달의 '어센틱 심볼' 칸 */
  authenticExpBonus: number | null;
  skillUpdatedAt: number | null;
  manualExpRate: number | null;
  masterLabelCount: number | null;  // API가 조회한 실제 착용 개수 (입력값과 별개, 표시용)
}

export interface EfficiencyItem {
  name: string;
  category: '30분 도핑' | '30일 도핑' | 'BM' | '마진';
  exp: number;
  priceMeso: number;
  efficiency: number;           // 가성비 (exp/meso)
  ratio: number;                // 가성비 배율 (relative to VIP 사우나)
  /** 한계 수련이 반영된 줄 — 순위에서 초록 배경. 30분 도핑은 토글로 따로 넣은 줄, 30일 도핑은 일 평균 수련이 들어갈 때 */
  training?: boolean;
}
