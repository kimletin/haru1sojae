'use client';

import { useEffect, useState } from 'react';
import { assetSlug } from '@/lib/assetSlug';
import { EXP_DOPING, AUTO_KEYS, sumExpDoping, mergeDoping, isBlocked, type DopingItem, type DopingBox, type ExpBonusAuto } from '@/data/expDoping';

interface Props {
  /** 지금까지 고른 것 (key → check는 0/1, percent는 적은 숫자) */
  selection: Record<string, number>;
  /** API가 읽어 온 값 (도핑 key → %). null이면 API 정보가 없는 캐릭터라 전 칸을 직접 입력한다. */
  auto: ExpBonusAuto | null;
  onApply: (selection: Record<string, number>, totalPct: number) => void;
  onClose: () => void;
}

/** 항목 한 칸.
 *  체크 항목은 칸 아무 데나 눌러도 켜고 꺼진다. 숫자 항목은 칸을 눌러도 아무 일이 없다 —
 *  입력칸에 포커스를 주면 커서가 깜빡여서 체크처럼 눌린 건지 헷갈린다.
 *  ⚠️ 이 칸은 button이 아니라 div라(숫자 칸이 input을 품어야 해서) 누른 자리에 글자 캐럿이
 *     놓인다 — select-none으로 막고, 아이콘은 pointer-events-none으로 클릭 대상에서 뺀다. */
function Tile({ item, value, blocked, locked, onChange }: { item: DopingItem; value: number; blocked: boolean; locked: boolean; onChange: (v: number) => void }) {
  const on = !blocked && value > 0;
  const label = item.short ?? item.name;
  const check = item.input === 'check';
  // 체크박스 자체를 누른 건 그 요소가 처리한다 — 여기서 또 뒤집으면 도로 꺼진다
  const hit = (e: React.MouseEvent) => {
    if (blocked || !check || (e.target as HTMLElement).tagName === 'INPUT') return;
    onChange(on ? 0 : 1);
  };
  return (
    <div
      title={blocked ? `${item.name} — 챌린저스 월드에서는 쓸 수 없습니다` : locked ? `${item.name} — 캐릭터 정보에서 가져옵니다` : item.name}
      onClick={hit}
      className={
        'w-[68px] shrink-0 flex flex-col items-center gap-0.5 p-1 rounded border-2 transition-colors select-none ' +
        (blocked
          ? 'opacity-40 cursor-not-allowed bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600'
          : (check ? 'cursor-pointer ' : '') +
            (on
              ? 'bg-orange-50 dark:bg-orange-900/30 border-orange-500'
              : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600' + (locked ? '' : ' hover:border-orange-400')))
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
      {locked ? (
        <span className="h-5 flex items-center text-[11px] font-medium text-gray-700 dark:text-zinc-200">
          {on ? `${value}%` : '-'}
        </span>
      ) : item.input === 'check' ? (
        <input
          type="checkbox"
          checked={on}
          disabled={blocked}
          onChange={e => onChange(e.target.checked ? 1 : 0)}
          className="w-3.5 h-3.5 accent-orange-500 cursor-pointer disabled:cursor-not-allowed"
        />
      ) : (
        /* 단위는 입력칸 바깥 오른쪽에 둔다 — 칸 안에 겹쳐 두면 숫자가 길어질 때 글자와 닿는다.
           레벨 항목(메르 링크·제로 유니온)은 %가 아니라 레벨을 적는 자리라 Lv로 둔다. */
        <div className="relative w-full h-5">
          {/* 터치 기기 확대 방지 — iOS는 font-size가 16px 미만인 칸을 누르면 화면을 확대한다.
              그래서 안쪽을 1/0.6875배로 키워 16px로 적고, 상자째 0.6875로 줄여 11px처럼 보이게 한다.
              ⚠️ 입력칸만 줄이면 안 된다 — 전에 그렇게 했다가 %가 따로 놀아 위로 떴다.
                 %까지 같은 상자에 넣고 통째로 줄여야 둘이 못 어긋난다.
              ⚠️ 상자 안 px 값은 전부 0.6875가 곱해져 보인다 — 원래 크기로 보이려면 나눠 적어야 한다
                 (1px→1.4545 · 2px→2.909 · 4px→5.8182 · 9px→13.0909).
              폭이 아니라 pointer-coarse로 가른다 — 확대는 창 크기가 아니라 터치에서 일어난다. */}
          <div className="absolute left-0 top-0 w-full h-full origin-top-left flex items-center gap-0.5 pointer-coarse:w-[calc(100%/0.6875)] pointer-coarse:h-[calc(100%/0.6875)] pointer-coarse:scale-[0.6875] pointer-coarse:gap-[2.909px]">
            <input
              type="number"
              value={blocked ? '' : value || ''}
              min={0}
              disabled={blocked}
              onChange={e => onChange(Math.max(0, Number(e.target.value) || 0))}
              // 칸 전체에 select-none을 걸어 뒀으니 입력칸에서만 되돌린다 — 안 그러면 글자 선택이 안 된다.
              // text-center! — globals.css의 `input[type=number] { text-align: right }`가 레이어 밖
              // 요소 선택자라 유틸리티 클래스를 이긴다. ! 가 없으면 오른쪽으로 붙는다.
              className="flex-1 min-w-0 h-full text-[11px] text-center! rounded border border-gray-300 dark:border-zinc-600 bg-white dark:bg-zinc-900 text-gray-700 dark:text-zinc-100 select-text cursor-text pointer-coarse:text-[16px] pointer-coarse:rounded-[5.8182px] pointer-coarse:border-[1.4545px]"
            />
            <span className="shrink-0 text-[9px] text-gray-400 dark:text-zinc-500 pointer-events-none pointer-coarse:text-[13.0909px]">
              {item.input === 'level' ? 'Lv' : '%'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ExpBonusModal({ selection, auto, onApply, onClose }: Props) {
  const [sel, setSel] = useState<Record<string, number>>(selection);
  // 창을 연 채 캐릭터 정보가 갱신돼도 잠긴 칸은 최신값을 보여준다
  const view = mergeDoping(sel, auto);
  const total = sumExpDoping(view);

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
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[70] p-4">
      <div
        className="bg-white dark:bg-zinc-900 rounded-xl shadow-xl p-5 w-full max-w-[560px] max-h-[88vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-3">
          <div>
            <h2 className="text-base font-bold text-gray-900 dark:text-zinc-100">추가 경험치 획득량</h2>
            <p className="text-xs text-gray-500 dark:text-zinc-400 mt-0.5">
              현재 획득량: <span className="text-orange-500 font-bold">{total}%</span>
            </p>
          </div>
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
            {auto && group.rows.some(row => row.some(box => box.items.some(it => AUTO_KEYS.has(it.key)))) && (
              <span className="ml-1.5 text-[10px] text-gray-400 dark:text-zinc-500">자동 · 수정 불가</span>
            )}
            {group.rows.map((row, ri) => (
              <div key={ri} className="flex flex-wrap items-start gap-1.5 mb-1.5">
                {row.map((box, bi) => (
                  <div
                    key={bi}
                    className={
                      // 택1 테두리는 '하나만 고르는 칸'임을 알리는 유일한 표시라 남긴다.
                      // 대신 택1이 아닌 묶음에도 같은 두께의 투명 테두리를 줘 높이를 맞춘다 —
                      // 없으면 한 줄에 섞였을 때 택1 쪽만 10px 내려앉는다.
                      'flex flex-wrap gap-1.5 rounded p-1 border ' +
                      (box.pickOne ? 'border-dashed border-gray-300 dark:border-zinc-600' : 'border-transparent')
                    }
                  >
                    {box.items.map(it => (
                      <Tile
                        key={it.key}
                        item={it}
                        value={view[it.key] ?? 0}
                        blocked={isBlocked(box, it.key, view)}
                        locked={!!auto && AUTO_KEYS.has(it.key)}
                        onChange={v => setItem(box, it.key, v)}
                      />
                    ))}
                  </div>
                ))}
              </div>
            ))}
          </div>
        ))}

        <div className="flex justify-end items-center gap-1.5 pt-1">
          <button
            onClick={onClose}
            className="h-7 px-3 rounded border border-gray-300 dark:border-zinc-600 text-[11px] text-gray-600 dark:text-zinc-300 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-800"
          >취소</button>
          <button
            onClick={() => { onApply(view, total); onClose(); }}
            className="h-7 px-3 rounded bg-orange-500 text-white text-[11px] font-semibold cursor-pointer hover:bg-orange-600"
          >적용</button>
        </div>
      </div>
    </div>
  );
}
