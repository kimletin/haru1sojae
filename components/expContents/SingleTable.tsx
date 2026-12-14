'use client';
import { useRef, useEffect } from 'react';
import Num from '@/components/ui/Num';
import { pctNoSign, NO_DATA, type ExpTableProps } from '@/components/expContents/shared';
import { useRowsViewport } from '@/components/expContents/useRowsViewport';

// ─── SingleTable (단일 컬럼, 최대 20행까지 표시하고 나머지는 내부 스크롤) ──────
export function SingleTable({ title, headerColor, titleColor, rows, levelLabel, valueLabel = '경험치', showPct = true, pctLevel, footer }: ExpTableProps) {
  const scrollRef = useRowsViewport(rows.length);
  const activeRef = useRef<HTMLTableRowElement>(null);

  useEffect(() => {
    requestAnimationFrame(() => {
      if (activeRef.current && scrollRef.current) {
        const container = scrollRef.current;
        const row = activeRef.current;
        const rowTop = row.offsetTop;
        const rowHeight = row.offsetHeight;
        container.scrollTop = rowTop - container.clientHeight / 2 + rowHeight / 2;
      }
    });
  }, [rows, scrollRef]);

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col">
      <div className={'px-4 py-2.5 border-b shrink-0 ' + headerColor}>
        <h3 className={'text-sm font-semibold text-center ' + titleColor}>{title}</h3>
      </div>
      <div ref={scrollRef} className="overflow-y-auto flex-1 min-h-0">
        <table className="table-fixed text-[12px] lg:text-sm border-collapse w-full">
          <colgroup>
            <col style={{width:'50%'}} /><col style={{width:'50%'}} />
          </colgroup>
          <thead className="sticky top-0 z-10">
            <tr className="bg-gray-100 dark:bg-zinc-800 border-b border-gray-200 dark:border-zinc-600">
              <th className="text-center px-3 py-2 text-gray-600 dark:text-zinc-400 font-bold whitespace-nowrap">{levelLabel}</th>
              <th className="text-center px-3 py-2 text-gray-600 dark:text-zinc-400 font-bold whitespace-nowrap">{valueLabel}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(row => {
              // 경험치는 있는데 그 레벨 경험치통을 아직 모르면 pctNoSign이 ''를 준다 — (+) 빈 괄호 방지
              const pct = row.value == null ? '' : pctNoSign(row.value, pctLevel ?? row.level);
              const meBg = row.isMe ? row.rowBg + ' font-bold ' : '';
              const txt = row.isMe ? row.textColor : 'text-gray-700 dark:text-zinc-300';
              const sub = row.isMe ? row.textColor : 'text-gray-400 dark:text-zinc-500';
              return (
                <tr key={row.level} ref={row.isMe ? activeRef : undefined} className={'border-b ' + (row.isMe ? '' : 'hover:bg-gray-50 dark:hover:bg-gray-700')}>
                  <td className={meBg + 'px-3 py-1.5 text-center ' + txt}>
                    {row.level}
                    {row.isMe && <span className={'ml-1.5 text-xs text-white px-1.5 py-0.5 rounded-full ' + row.badgeColor}>나</span>}
                  </td>
                  <td className={meBg + 'px-3 py-1.5 text-center ' + txt}>
                    {row.value == null ? (
                      <span className="text-gray-300 dark:text-zinc-600">{NO_DATA}</span>
                    ) : (
                      <>
                        <Num n={row.value} />
                        {showPct && pct && <span className={'text-xs ml-1 ' + sub}>(+{pct})</span>}
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {footer && (
        <div className="px-4 py-2 flex items-center justify-end border-t border-gray-100 dark:border-zinc-700 shrink-0">
          {footer}
        </div>
      )}
    </div>
  );
}
