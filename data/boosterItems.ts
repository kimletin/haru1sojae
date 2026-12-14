// 부스터류 아이템 — 1개를 쓰면 부스터몹이 190마리 젠되고, 그 몹 하나가 사냥터 몹
// 여러 마리분 경험치를 준다. VIP/HEXA 부스터와 구조가 완전히 같고 mobRate만 다르다.
//
//   1개당 경험치 = 사냥터 몹 1마리 경험치 × mobRate × BOOSTER_SPAWN_COUNT
//
// 추가 경험치·룬·버닝을 받는 건 VIP/HEXA뿐이다. 이벤트 둘은 인게임 설명이 '순경험치 N배'라
// 보너스를 타지 않는다 — takesExpBonus로 갈린다.
//
// 기준이 캐릭터 레벨이 아니라 '지금 잡고 있는 사냥터 몹'이라, 표의 행은 몬스터 레벨이다
// (트레져 헌터와 같다). 레벨차 경험치 페널티도 받지 않는다 — lib/calculator.ts의
// getGroundMobExp 주석 참고.
//
// mobRate만 다른 같은 종류라 VIP/HEXA 부스터 몇 개분인지가 mobRate 비율로 바로 나온다
// (혹한의 폭실리언 결정 80개분 · 골드리치의 저금통 17개분). 화면에는 안 띄운다.

/** 부스터 1개가 스폰하는 부스터몹 마릿수 — 100초 동안 10마리씩 19번 젠 */
export const BOOSTER_SPAWN_COUNT = 190;
/** 부스터몹 1마리 = 일반 몹 몇 마리분 경험치인지 (VIP/HEXA) */
export const VIP_BOOSTER_MOB_RATE = 10;

export interface BoosterItem {
  /** 표 제목에 쓰는 정식 명칭 */
  name: string;
  /** 상단 선택 버튼 표기 — SubTabs는 whitespace-nowrap이라 한 줄로 두어야 한다 */
  label: string;
  icon: string;
  /** 부스터몹 1마리가 사냥터 몹 몇 마리분인지 — VIP/HEXA의 10배 자리에 오는 값 */
  mobRate: number;
  /** 이벤트 한정이면 기간('M/D-M/D') — 상단 탭에 EVENT 휘장이 붙는다 */
  eventPeriod?: string;
  /** 추가 경험치·룬·버닝을 받는지. VIP/HEXA만 받고, 이벤트 둘은 '순경험치 N배'라 안 받는다.
   *  안 받는 아이템은 표·시뮬레이터에서 배율을 곱하지 않고 입력칸도 숨긴다. */
  takesExpBonus: boolean;
}

/** 상시 부스터 — 황금 태엽 · VIP · HEXA가 전부 같은 값이라 한 항목으로 둔다.
 *  '사막에 눈이 내리면'의 얼어붙은 폭실리언 결정·집결의 종도 여기 포함된다
 *  (경험치가 같아 따로 표를 만들 이유가 없다 — 개수에 함께 세면 된다). */
export const VIP_BOOSTER: BoosterItem = {
  name: 'VIP/HEXA 부스터',
  label: 'VIP/HEXA 부스터',
  icon: 'VIP 부스터',
  mobRate: VIP_BOOSTER_MOB_RATE,
  takesExpBonus: true,
};

/** 아이템 1개(또는 1마리)가 주는 경험치 — 사냥터 몹 1마리 경험치를 넘기면 된다 */
export function boosterExpPerUse(item: BoosterItem, groundMobExp: number): number {
  return groundMobExp * item.mobRate * BOOSTER_SPAWN_COUNT;
}

/** '사막에 눈이 내리면' 이벤트 한정(2026-12-17 ~ 2027-02-17) — 종료 후 삭제.
 *  같은 이벤트의 '얼어붙은 폭실리언 결정'과 '집결의 종'은 기존 VIP/HEXA 부스터와
 *  경험치가 같아서 여기 넣지 않는다 — 부스터 개수에 함께 세면 된다
 *  (CharacterInfoStep의 '30분 내 사용 부스터' 입력칸 주석 참고). */
export const FRIGID_PUXILLIAN_CRYSTAL: BoosterItem = {
  name: '혹한의 폭실리언 결정',
  label: '혹한의 폭실리언 결정',
  icon: '혹한의 폭실리언 결정',
  mobRate: 800,
  eventPeriod: '12/17-2/17',
  takesExpBonus: false,
};

/** '골드리치의 비밀금고' 이벤트 한정(2026-12-17 ~ 2027-01-20) — 종료 후 삭제.
 *  저금통을 쓰면 플라잉 머니가 부스터처럼 젠되고, 그 한 마리가 사냥터 몹 170마리분이다.
 *
 *  ⚠️ 플라잉 머니는 1% 확률로 '플라잉 골드 머니'로 나오는데 그 mobRate를 아직 모른다.
 *     지금 값은 전부 일반 플라잉 머니로 본 것이라 실제보다 살짝 낮다
 *     — 수치가 나오면 기댓값(0.99 × 170 + 0.01 × 골드)으로 바꾸면 된다. */
export const GOLDRICH_BANK: BoosterItem = {
  name: '골드리치의 저금통',
  label: '골드리치의 저금통',
  icon: '골드리치의 저금통',
  mobRate: 170,
  eventPeriod: '12/17-1/20',
  takesExpBonus: false,
};
