'use client';

import { useState } from 'react';
import { PENDING_VALUES } from '@/data/pendingValues';

/** 아직 실측하지 못한 값이 있다고 알리는 상단 공지.
 *  기본은 접어 둔다 — 늘 떠 있는 안내라 펼쳐 두면 표가 그만큼 밀린다.
 *  data/pendingValues.ts가 비면 아무것도 그리지 않는다. */
export default function PendingNotice() {
  const [open, setOpen] = useState(false);
  if (PENDING_VALUES.length === 0) return null;

  return (
    <div className="rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20">
      <button
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center gap-1.5 px-2.5 py-1.5 cursor-pointer text-left"
      >
        <span className="text-[11px] shrink-0">⚠️</span>
        <span className="flex-1 text-[11px] font-bold text-amber-800 dark:text-amber-300">
          아직 확인되지 않은 값 {PENDING_VALUES.length}건
        </span>
        <span className="text-[10px] text-amber-600 dark:text-amber-400 shrink-0">{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <ul className="px-2.5 pb-2 space-y-0.5">
          {PENDING_VALUES.map(v => (
            <li key={v.item} className="text-[11px] leading-relaxed text-amber-900 dark:text-amber-200/90">
              <span className="font-semibold">{v.item}</span>
              <span className="text-amber-700 dark:text-amber-300/70"> — {v.note}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
