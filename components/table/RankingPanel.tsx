'use client';

import CardHeader from '@/components/ui/CardHeader';

import { EfficiencyItem } from '@/types';
import ItemName, { type ParkBonus } from '@/components/ui/ItemName';
import TooltipWrapper from '@/components/ui/TooltipWrapper';
import { rankColor, RankBadge, computeTieRanks } from '@/components/ui/ranking';

function expPer100M(efficiency: number): React.ReactNode {
  return (
    <div className="text-center">
      <div className="text-orange-200">1억 메소 당 경험치</div>
      <div className="font-semibold">{Math.round(efficiency * 1e8).toLocaleString('ko-KR')}</div>
    </div>
  );
}

interface Props {
  items: EfficiencyItem[];
  /** 몬파 행 끝 보약 아이콘용 (CharMeta.monsterParkBonuses) — 효율표와 같은 표시 */
  parkBonuses?: ParkBonus[] | null;
}

export default function RankingPanel({ items, parkBonuses }: Props) {
  // 가성비 유효(ratio>0) 항목만 순위 매기고, 가격 미입력 등으로 계산 불가(ratio<=0)한 항목은 "-" 표시 + 맨 아래로
  const valid = items.filter(it => it.ratio > 0);
  const invalid = items.filter(it => it.ratio <= 0);
  const ordered = [...valid, ...invalid];
  // 계산값(ratio)이 같으면 공동 순위 — 표시 반올림이 아닌 원본 값 기준
  const ranks = computeTieRanks(valid, (it) => it.ratio);
  return (
    <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-700 overflow-hidden flex flex-col">
      <CardHeader title="가성비 순위" />
      <div>
        {ordered.map((item, i) => {
          const isValid = i < valid.length;
          // 한계 수련이 반영된 줄만 옅은 초록(효율표와 같다). 30분 도핑 수련 줄은 이름이 같아 색으로만 구분된다.
          // 신규 항목은 배경 없이 이름 옆 New 태그로만 알린다(2026-12-31)
          const rowCls = item.training
            ? 'bg-emerald-100/70 dark:bg-emerald-900/45 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border-emerald-200/70 dark:border-emerald-800/60'
            : 'hover:bg-gray-50 dark:hover:bg-gray-700 border-gray-100 dark:border-zinc-700';
          return (
          <div
            key={item.name + (item.training ? '-training' : '')}
            className={'flex items-center gap-2 px-4 py-1.5 transition-colors border-b ' + rowCls}
          >
            {isValid ? (
              <RankBadge rank={ranks[i]} />
            ) : (
              <span className="min-w-[20px] h-5 px-1 rounded bg-gray-300 dark:bg-zinc-600 text-white text-xs flex items-center justify-center shrink-0 font-bold">-</span>
            )}
            <span className="text-[12px] lg:text-sm text-gray-700 dark:text-zinc-300 flex-1 flex items-center gap-0.5 min-w-0"><ItemName name={item.name} parkBonuses={parkBonuses} /></span>
            {isValid ? (
              <TooltipWrapper className="ml-2 shrink-0" tip={expPer100M(item.efficiency)}>
                <span className="text-[12px] lg:text-sm font-semibold cursor-default" style={{ color: rankColor(ranks[i], valid.length) }}>
                  {(item.ratio * 100).toFixed(1) + '%'}
                </span>
              </TooltipWrapper>
            ) : (
              <span className="text-[12px] lg:text-sm font-semibold text-right ml-2 text-gray-300 dark:text-zinc-600">-</span>
            )}
          </div>
          );
        })}
      </div>
    </div>
  );
}
