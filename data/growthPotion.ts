// 성장의 비약 — 레벨업 경험치통만큼을 주는 아이템들. 캐릭터 레벨별 1개당 경험치 표를 만든다.
//
//  · 성장의 비약 (200~N): 지금 레벨이 N 이하면 '지금 레벨의 경험치통', N을 넘으면 'N레벨의 경험치통'
//  · 달성의 비약: 1레벨에서 그 레벨까지 오르는 데 드는 경험치(고정)
//  · 하이퍼 성장 비약 (284): 284→285 경험치통(고정)
//  · 추가 경험치는 받지 않고, 버닝 BEYOND MAX는 받는다. 개수만큼 쓰면 쓸 때마다 그 레벨로 다시 구해 레벨업이 이어진다
//
// ⚠️ 서비스 레벨 범위가 260부터라 (200~249)·(200~259)는 사실상 고정값이다.
//    아래 수치는 레벨 표(260~)에 없어서 따로 적는다(2026-12-16 실측값). 값을 null로 두면 그 비약은 '수치 없음'으로 보이고
//    종합 계산기에도 안 나온다.
// 259레벨 경험치통은 레벨 표 쪽(data/levelExp.ts의 EXP_BUCKET_259)에서 가져온다 — 같은 실측값을 두 군데 적지 않는다.
import { LEVEL_EXP, MIN_LEVEL, MAX_LEVEL, EXP_BUCKET_259 } from '@/data/levelExp';

/** 249레벨의 경험치통(249→250에 필요한 경험치) */
export const EXP_BUCKET_249: number | null = 155_483_188_174;
/** 1레벨에서 250레벨(0%)까지의 누적 경험치 */
export const EXP_CUM_TO_250: number | null = 2_487_551_550_398;

export interface GrowthPotion {
  key: string;
  /** 표 제목·시뮬레이터에 쓰는 정식 명칭 */
  name: string;
  /** 상단 탭 버튼 표기(좁은 칸에서 줄바꿈되지 않게 줄임) */
  label: string;
  /** 종합 계산기 노드·결과에 쓰는 이름 */
  short: string;
  icon: string;
  color: string;
  /** 캐릭터 레벨별 1개당 경험치. 수치를 아직 모르면 null */
  table: Record<number, number> | null;
}

const bucket = (lv: number): number | null => LEVEL_EXP[lv]?.required ?? null;

/** 레벨마다 per(lv)를 구해 표로 만든다. 하나라도 값이 없으면 표 전체를 null로 — 구멍 난 표로 계산하지 않는다 */
function build(per: (lv: number) => number | null): Record<number, number> | null {
  const t: Record<number, number> = {};
  for (let lv = MIN_LEVEL; lv < MAX_LEVEL; lv++) {
    const v = per(lv);
    if (v == null) return null;
    t[lv] = v;
  }
  return t;
}
/** 지금 레벨의 경험치통, cap을 넘으면 cap레벨의 경험치통 */
const capped = (cap: number) => (lv: number) => bucket(Math.min(lv, cap));
const fixed = (v: number | null) => () => v;

export const GROWTH_POTIONS: readonly GrowthPotion[] = [
  { key: 'growth249', name: '성장의 비약 (200~249)', label: '성장의 비약 (200~249)', short: '성장의 비약 (200~249)', icon: '성장의 비약 (200~249)', color: '#e0558f', table: build(fixed(EXP_BUCKET_249)) },
  { key: 'growth259', name: '성장의 비약 (200~259)', label: '성장의 비약 (200~259)', short: '성장의 비약 (200~259)', icon: '성장의 비약 (200~259)', color: '#c050c0', table: build(fixed(EXP_BUCKET_259)) },
  { key: 'growth269', name: '성장의 비약 (200~269)', label: '성장의 비약 (200~269)', short: '성장의 비약 (200~269)', icon: '성장의 비약 (200~269)', color: '#9a6bd8', table: build(capped(269)) },
  { key: 'growth279', name: '성장의 비약 (200~279)', label: '성장의 비약 (200~279)', short: '성장의 비약 (200~279)', icon: '성장의 비약 (200~279)', color: '#e8a21a', table: build(capped(279)) },
  { key: 'achieve250', name: '250레벨 달성의 비약', label: '250레벨 달성의 비약', short: '250레벨 달성의 비약', icon: '250레벨 달성의 비약', color: '#2aa5a5', table: build(fixed(EXP_CUM_TO_250)) },
  { key: 'hyper284', name: '하이퍼 성장 비약 (284)', label: '하이퍼 성장 비약 (284)', short: '하이퍼 성장 비약 (284)', icon: '하이퍼 성장 비약 (284)', color: '#e0443e', table: build(fixed(bucket(284))) },
];
