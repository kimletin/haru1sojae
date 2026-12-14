// 경험치 콘텐츠 표 공용 — pctNoSign 헬퍼 + 공용 타입.
import { LEVEL_EXP, MAX_LEVEL } from '@/data/levelExp';

/** 수치가 아직 없는 칸. 표는 만렙 직전까지 행을 다 만들고 빈 칸을 이걸로 그린다. */
export const NO_DATA = '-';

// 퍼센트 표시 (메인 값)
export function pctNoSign(exp: number, level: number) {
  const req = LEVEL_EXP[level]?.required;
  if (!req) return '';
  return ((exp / req) * 100).toFixed(3) + '%';
}

/** 캐릭터 레벨을 분모로 쓰는 표(몬스터파크·트레져 헌터)에서 %를 보여줄 수 있는지.
 *  - 캐릭터가 없으면 기준이 없다
 *  - 만렙은 LEVEL_EXP의 required가 MAX_SAFE_INTEGER라 무엇을 넣어도 0.000%로 찍힌다
 *  - 그 레벨의 필요 경험치를 아직 모르면 분모가 없다 (만렙이 먼저 오른 구간)
 *  행이 곧 캐릭터 레벨인 표(에픽 던전·잠수맵·EXP 교환권·농장)는 만렙 행이 아예 없어 해당 없다. */
export function canShowPct(hasCharacter: boolean, charLevel: number): boolean {
  return hasCharacter && charLevel < MAX_LEVEL && LEVEL_EXP[charLevel] != null;
}

export interface ExpTableProps {
  title: string;
  headerColor: string;
  titleColor: string;
  /** value가 null이면 아직 수치가 없는 레벨 — '-'로 그린다 */
  rows: { level: number; value: number | null; isMe: boolean; badgeColor: string; textColor: string; rowBg: string }[];
  levelLabel: string;
  valueLabel?: string;
  /** 경험치 옆 (+x.xxx%) 표시 여부. 행이 몬스터 레벨인 표는 캐릭터가 없으면 숨긴다 */
  showPct?: boolean;
  /** %의 분모로 쓸 레벨. 없으면 행 레벨을 쓴다.
   *  행이 몬스터 레벨인 표는 경험치를 받는 쪽이 캐릭터라 캐릭터 레벨을 넘겨야 한다 —
   *  행 레벨을 쓰면 "몹 레벨 기준 경험치통"이라는 없는 기준이 된다 */
  pctLevel?: number;
  /** 카드 맨 아래에 붙는 줄 (에픽 던전 표의 보약 입력칸과 같은 자리) */
  footer?: React.ReactNode;
}

export interface BonusEntry { name: string; pct: number; }
