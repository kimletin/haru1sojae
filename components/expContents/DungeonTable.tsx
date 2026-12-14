'use client';
import { useState, useRef, useEffect } from 'react';
import Num from '@/components/ui/Num';
import SimNumInput from '@/components/expContents/SimNumInput';
import { pctNoSign, NO_DATA } from '@/components/expContents/shared';
import { useRowsViewport } from '@/components/expContents/useRowsViewport';

// ─── DungeonTable ─────────────────────────────────────────────────────────────

interface DungeonTableProps {
  title: string;
  levels: number[];
  data: Record<number, { stage0: number; stage1: number; stage2: number }>;
  charLevel: number;
  headerColor: string;
  titleColor: string;
  badgeColor: string;
  rowBg: string;
  textColor: string;
  epicDungeonBonus: number;
  scrollKey?: string;
  hasCharacter?: boolean;
}

export function DungeonTable({ title, levels, data, charLevel, headerColor, titleColor, badgeColor, rowBg, textColor, epicDungeonBonus, scrollKey, hasCharacter = true }: DungeonTableProps) {
  const scrollRef = useRowsViewport(levels.length);
  const activeRef = useRef<HTMLTableRowElement>(null);
  const tableRef = useRef<HTMLDivElement>(null);
  const [epicBonusInput, setEpicBonusInput] = useState(epicDungeonBonus > 0 ? String(epicDungeonBonus) : '');

  useEffect(() => {
    setEpicBonusInput(epicDungeonBonus > 0 ? String(epicDungeonBonus) : '');
  }, [epicDungeonBonus]);

  const bonusPct = parseFloat(epicBonusInput) || 0;

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (activeRef.current && scrollRef.current) {
        const container = scrollRef.current;
        const row = activeRef.current;
        const offset = row.offsetTop - container.clientHeight / 2 + row.clientHeight / 2;
        container.scrollTop = offset;
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [charLevel, scrollKey, scrollRef]);

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col">
      <div className={'px-4 py-2.5 border-b shrink-0 ' + headerColor}>
        <h3 className={'text-sm font-semibold text-center ' + titleColor}>{title}</h3>
      </div>

      <div ref={scrollRef} className="flex-1 min-h-0 overflow-y-auto">
        <div ref={tableRef}>
          <table className="table-fixed text-[12px] lg:text-sm border-collapse w-full">
            <thead className="sticky top-0 z-10">
              <tr className="bg-gray-100 dark:bg-zinc-800 border-b border-gray-200 dark:border-zinc-600">
                <th className="text-center px-4 py-2 text-gray-600 dark:text-zinc-400 font-bold whitespace-nowrap">레벨</th>
                <th className="text-center px-4 py-2 text-gray-600 dark:text-zinc-400 font-bold whitespace-nowrap">0단계</th>
                <th className="text-center px-4 py-2 text-gray-600 dark:text-zinc-400 font-bold whitespace-nowrap">1단계</th>
                <th className="text-center px-4 py-2 text-gray-600 dark:text-zinc-400 font-bold whitespace-nowrap">2단계</th>
              </tr>
            </thead>
            <tbody>
              {levels.map(lv => {
                const d = data[lv];
                const isMe = hasCharacter && lv === charLevel;
                const baseColor = isMe ? textColor : 'text-gray-700 dark:text-zinc-300';
                const subColor  = isMe ? textColor : 'text-gray-400 dark:text-zinc-500';

                // 수치 미확보 레벨은 세 칸을 '-'로 그린다 (행을 빼면 만렙이 오른 걸 표에서 알 수 없다)
                const bonusAmt = d ? Math.round(d.stage0 * bonusPct / 100) : 0;
                const stages = d ? [d.stage0 + bonusAmt, d.stage1 + bonusAmt, d.stage2 + bonusAmt] : null;

                return (
                  <tr
                    key={lv}
                    ref={isMe ? activeRef : undefined}
                    className={'border-b ' + (isMe ? rowBg + ' font-bold' : 'hover:bg-gray-50 dark:hover:bg-gray-700')}
                  >
                    <td className={'px-4 py-1.5 text-center whitespace-nowrap ' + baseColor}>
                      {lv}
                      {isMe && <span className={'ml-1.5 text-xs text-white px-1.5 py-0.5 rounded-full ' + badgeColor}>나</span>}
                    </td>
                    {[0, 1, 2].map(i => (
                      <td key={i} className={'px-4 py-1.5 text-center ' + baseColor}>
                        {stages == null ? (
                          <span className="text-gray-300 dark:text-zinc-600">{NO_DATA}</span>
                        ) : (
                          <>
                            <Num n={stages[i]} />
                            {/* 그 레벨 경험치통을 아직 모르면 ''가 와서 (+) 빈 괄호가 된다 */}
                            {pctNoSign(stages[i], lv) && (
                              <span className={'text-xs ml-1 ' + subColor}>(+{pctNoSign(stages[i], lv)})</span>
                            )}
                          </>
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      <div className="px-4 py-2 flex items-center justify-end border-t border-gray-100 dark:border-zinc-700 shrink-0">
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-gray-500 dark:text-zinc-400">보약</span>
          <SimNumInput value={epicBonusInput} onChange={setEpicBonusInput} unit="%" pad="4" width="w-14" height="h-[22px]" max={200} />
        </div>
      </div>

    </div>
  );
}
