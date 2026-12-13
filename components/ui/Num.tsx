'use client';

import TooltipWrapper from '@/components/ui/TooltipWrapper';

interface NumProps {
  /** bigint는 1경을 넘어 number로는 끝자리가 어긋나는 값용 — 누적 경험치 등 */
  n: number | bigint;
  className?: string;
}

// 소수 2자리로 자르되 끝의 불필요한 0 제거: 3.00→3, 1.20→1.2, 1.23→1.23
function trimZeros(v: number): string {
  return v.toFixed(2).replace(/\.?0+$/, '');
}
export function fmtNum(n: number | bigint): string {
  // 줄임 표기는 세 자리면 되므로 bigint도 number로 바꿔 쓴다
  const num = Number(n);
  const abs = Math.abs(num);
  // 경(1e16)까지 — 만렙 349의 필요 경험치가 4경대라 조에서 멈추면 '41929.35조'가 된다
  if (abs >= 1e16) return trimZeros(num / 1e16) + '경';
  if (abs >= 1e12) return trimZeros(num / 1e12) + '조';
  if (abs >= 1e8)  return trimZeros(num / 1e8) + '억';
  if (abs >= 1e4)  return trimZeros(num / 1e4) + '만';
  return num.toLocaleString('ko-KR');
}

/** 툴팁에 뿌리는 전체 숫자.
 *
 *  1경쯈부터는 Number.toString()이 '원래 값으로 돌아오는 가장 짧은 표기'를 골라
 *  끝자리가 바뀜다 (41,929,353,792,547,312 -> ...310). 저장된 값 자체는 정확하므로
 *  BigInt로 꺼내면 원래 숫자가 그대로 나온다.
 *  (레벨별 필요 경험치 Lv.340·345~349가 여기 해당한다 — data/levelExp.ts 참고) */
export function fmtExact(n: number | bigint): string {
  // bigint는 이미 정확한 정수라 그대로 찍으면 된다
  if (typeof n === 'bigint') return n.toLocaleString('ko-KR');
  const rounded = Math.round(n);
  if (!Number.isFinite(rounded)) return String(rounded);
  // BigInt는 정수가 아니면 던지므로 한도 안까지는 그냥 써온 방식을 유지한다
  if (Math.abs(rounded) <= Number.MAX_SAFE_INTEGER) return rounded.toLocaleString('ko-KR');
  return BigInt(rounded).toLocaleString('ko-KR');
}

export default function Num({ n, className }: NumProps) {
  const abs = Math.abs(Number(n));
  const isAbbreviated = abs >= 1e4;
  const abbreviated = fmtNum(n);
  const exact = fmtExact(n);

  if (!isAbbreviated) {
    return <span className={className}>{abbreviated}</span>;
  }

  return (
    <TooltipWrapper tip={exact} className={className}>
      <span className="cursor-help">{abbreviated}</span>
    </TooltipWrapper>
  );
}
