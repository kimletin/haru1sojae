'use client';

import { useEffect, useState } from 'react';
import { assetSlug } from '@/lib/assetSlug';
import { EXP_DOPING, sumExpDoping, type DopingItem, type DopingBox } from '@/data/expDoping';

interface Props {
  /** 지금까지 고른 것 (key → check는 0/1, percent·level은 적은 숫자) */
  selection: Record<string, number>;
  onApply: (selection: Record<string, number>, totalPct: number) => void;
  onClose: () => void;
}

/** 항목 한 칸.
 *  체크 항목은 칸 아무 데나 눌러도 켜고 꺼진다. 숫자 항목은 칸을 눌러도 아무 일이 없다 —
 *  입력칸에 포커스를 주면 커서가 깜빡여서 체크처럼 눌린 건지 헷갈린다.
 *  ⚠️ 이 칸은 button이 아니라 div라(숫자 칸이 input을 품어야 해서) 누른 자리에 글자 캐럿이
 *     놓인다 — select-none으로 막고, 아이콘은 pointer-events-none으로 클릭 대상에서 뺀다. */
function Tile({ item, value, onChange }: { item: DopingItem; value: number; onChange: (v: number) => void }) {
  const on = value > 0;
  const label = item.short ?? item.name;
  const check = item.input === 'check';
  // 체크박스 자체를 누른 건 그 요소가 처리한다 — 여기서 또 뒤집으면 도로 꺼진다
  const hit = (e: React.MouseEvent) => {
    if (!check || (e.target as HTMLElement).tagName === 'INPUT') return;
    onChange(on ? 0 : 1);
  };
  return (
    <div
      title={item.name}
      onClick={hit}
      className={
        'w-[68px] shrink-0 flex flex-col items-center gap-0.5 p-1 rounded border-2 transition-colors select-none ' +
        (check ? 'cursor-pointer ' : '') +
        (on
          ? 'bg-orange-50 dark:bg-orange-900/30 border-orange-500'
          : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 hover:border-orange-400')
      }
    >
      <div className="relative w-8 h-8 flex items-center justify-center">
        {item.icon
          ? <img src={`/icons/${assetSlug(item.icon)}.png`} alt="" draggable={false} className="w-8 h-8 object-contain pointer-events-none select-none" />
          : <span className="w-8 h-8 rounded bg-gray-100 dark:bg-zinc-700" />}
        {/* 아직 %를 모르는 항목 — 켜도 합계에 안 잡힌다 */}
        {item.todo && (
          <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-gray-400 text-white text-[9px] font-bold flex items-center justify-center">?</span>
        )}
      </div>
      <span className="text-[9px] leading-tight text-center text-gray-600 dark:text-zinc-400 line-clamp-2">{label}</span>
      {item.input === 'check' ? (
        <input
          type="checkbox"
          checked={on}
          onChange={e => onChange(e.target.checked ? 1 : 0)}
          className="w-3.5 h-3.5 accent-orange-500 cursor-pointer"
        />
      ) : (
        <input
          type="number"
          value={value || ''}
          min={0}
          onChange={e => onChange(Math.max(0, Number(e.target.value) || 0))}
          // 칸 전체에 select-none을 걸어 뒀으니 입력칸에서만 되돌린다 — 안 그러면 글자 선택이 안 된다
          className="w-full h-5 text-[11px] text-center rounded border border-gray-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 text-gray-700 dark:text-zinc-100 select-text cursor-text"
        />
      )}
    </div>
  );
}

export default function ExpBonusModal({ selection, onApply, onClose }: Props) {
  const [sel, setSel] = useState<Record<string, number>>(selection);
  const total = sumExpDoping(sel);

  // 스크롤 잠금은 부모(정보 수정)가 이미 걸어 뒀다. lib/scrollLock은 중첩을 세지 않아
  // 여기서 또 잠그면 이 모달만 닫아도 배경 스크롤이 풀려 버린다 — 건드리지 않는다.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const setItem = (box: DopingBox, key: string, v: number) => {
    setSel(prev => {
      const next = { ...prev, [key]: v };
      // 택1 묶음은 하나를 켜면 나머지를 끈다
      if (box.pickOne && v > 0) for (const it of box.items) if (it.key !== key) next[it.key] = 0;
      return next;
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[70] p-4" onClick={onClose}>
      <div
        className="bg-white dark:bg-zinc-900 rounded-xl shadow-xl p-5 w-full max-w-[560px] max-h-[88vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-bold text-gray-900 dark:text-zinc-100">
            추가 경험치 <span className="text-orange-500">{total}%</span>
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 dark:hover:text-zinc-300 transition-colors cursor-pointer text-xl leading-none"
          >×</button>
        </div>

        {EXP_DOPING.map(group => (
          <div key={group.label} className="mb-3">
            <span className="inline-block text-[11px] font-bold text-orange-500 dark:text-orange-400 border border-orange-300 dark:border-orange-700 rounded px-1.5 py-0.5 mb-1.5">
              {group.label}
            </span>
            {group.rows.map((row, ri) => (
              <div key={ri} className="flex flex-wrap items-start gap-1.5 mb-1.5">
                {row.map((box, bi) => (
                  <div
                    key={bi}
                    className={
                      'flex flex-wrap gap-1.5 ' +
                      (box.pickOne ? 'border border-dashed border-gray-300 dark:border-zinc-600 rounded p-1' : '')
                    }
                  >
                    {box.items.map(it => (
                      <Tile key={it.key} item={it} value={sel[it.key] ?? 0} onChange={v => setItem(box, it.key, v)} />
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        ))}

        <div className="flex gap-2 pt-1">
          <button
            onClick={onClose}
            className="flex-1 h-9 rounded border border-gray-300 dark:border-zinc-600 text-sm text-gray-600 dark:text-zinc-300 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-800"
          >취소</button>
          <button
            onClick={() => { onApply(sel, total); onClose(); }}
            className="flex-1 h-9 rounded bg-orange-500 text-white text-sm font-semibold cursor-pointer hover:bg-orange-600"
          >적용</button>
        </div>
      </div>
    </div>
  );
}
