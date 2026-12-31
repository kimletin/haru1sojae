'use client';

// 종합 계산기(캘린더) — 날짜 하나를 눌렀을 때 뜨는 창. 그날 이용할 컨텐츠를 넣은 순서대로 보여 주고,
// 손잡이를 끌어 순서를 바꾸거나 고치기·지우기·더하기를 한다. 노드는 한 줄짜리 목록으로 보여 준다(2026-12-31).
// 넣기·고치기는 ComboBlockModal(이 창 위에 한 겹 더 뜬다)이 하고, 결과는 ComboSimulator가 계획 전체로 센 값을 받는다.

import { useEffect, useRef, useState } from 'react';
import { fmtNum } from '@/components/ui/Num';
import TooltipWrapper from '@/components/ui/TooltipWrapper';
import { assetSlug } from '@/lib/assetSlug';
import { lockScroll, unlockScroll } from '@/lib/scrollLock';
import { MAX_LEVEL } from '@/data/levelRange';
import { rareLabel } from '@/data/boosterItems';
import { EPIC_KEY, MP_KEY, boosterRareChance, comboMinLevel, comboNodeLabel, comboTiers, type ComboContent } from '@/data/comboContents';
import { longDateLabel } from '@/data/comboCalendar';
import type { ComboStep } from '@/components/expContents/simMath';
import type { ComboBlock } from '@/types';

/** 하나도 못 쓰는 자리의 노드 색 — 라이트·다크 양쪽에서 읽히는 중간 명도 */
const UNUSABLE_COLOR = '#9ca3af';

/** 입력칸에 적은 수 → 최소 단위 수(잠수맵은 5초 틱). 빈칸·헛값은 0 */
export function toUnits(c: ComboContent, raw: string): number {
  // 에픽 던전은 횟수를 받지 않고 늘 1회다 — 예전에 다른 수로 저장된 노드가 있어도 1로 센다
  if (c.key === EPIC_KEY) return 1;
  const n = c.decimal ? parseFloat(raw) : parseInt(raw);
  if (!n || isNaN(n) || n < 0) return 0;
  return Math.round(n * c.unitsPerInput);
}

/** 최소 단위 수 → 사람이 읽는 양('12시간' · '5,000개') */
function unitsLabel(c: ComboContent, units: number): string {
  const n = units / c.unitsPerInput;
  if (c.inputUnit !== '시간') return `${n.toLocaleString('ko-KR')}${c.inputUnit}`;
  const h = Math.floor(n);
  const m = Math.round((n - h) * 60);
  return (h > 0 ? `${h}시간 ` : '') + (m > 0 ? `${m}분` : h > 0 ? '' : '0분');
}

interface Props {
  day: string;
  /** 그날 노드(넣은 순서). 몬파 요일은 날짜로 맞춘 값 */
  blocks: ComboBlock[];
  contentOf: Map<number, ComboContent>;
  stepById: Map<number, ComboStep>;
  /** 노드 창이 위에 떠 있으면 Esc를 그쪽에 맡긴다(둘이 같이 닫히지 않게) */
  childOpen: boolean;
  onReorder: (blocks: ComboBlock[]) => void;
  onRemove: (id: number) => void;
  onEdit: (block: ComboBlock) => void;
  onAdd: () => void;
  onClose: () => void;
}

export default function ComboDayModal({ day, blocks, contentOf, stepById, childOpen, onReorder, onRemove, onEdit, onAdd, onClose }: Props) {
  useEffect(() => {
    lockScroll();
    return unlockScroll;
  }, []);

  const childOpenRef = useRef(childOpen);
  childOpenRef.current = childOpen;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !childOpenRef.current) onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // 드래그 중 포인터 이벤트가 렌더보다 빨리 와도 최신 목록 위에서 고치도록 ref로 한 번 더 든다
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const move = (from: number, to: number) => {
    const next = [...blocksRef.current];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    blocksRef.current = next;
    onReorder(next);
  };

  // 블럭 순서 바꾸기 — 캐릭터 슬롯과 같은 포인터 이벤트라 모바일에서도 된다.
  // 손잡이에서만 시작해 창 스크롤을 막지 않는다
  const listRef = useRef<HTMLDivElement>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const handleDragMove = (clientY: number) => {
    if (dragId === null || !listRef.current) return;
    const list = blocksRef.current;
    const from = list.findIndex(b => b.id === dragId);
    if (from < 0) return;
    // ⚠️ 목록의 자식 하나 = 블럭 하나 — 블럭 사이에 다른 요소를 끼우면 여기 index와 blocks의 index가 어긋난다
    // 마지막 칸은 '컨텐츠 추가'라 블럭이 아니다 — 앞의 blocks.length개만 본다
    const cells = (Array.from(listRef.current.children) as HTMLElement[]).slice(0, list.length);
    let to = cells.findIndex(r => {
      const box = r.getBoundingClientRect();
      return clientY < box.top + box.height / 2;
    });
    if (to === -1) to = cells.length - 1;
    if (to !== from) move(from, to);
  };
  // 끄는 동안의 움직임·놓기는 손잡이가 아니라 창 전체에서 받는다. 순서가 바뀌면 React가 노드를 DOM에서 옮기는데(뗐다 다시 붙임),
  // 그러면 손잡이에 걸어 둔 포인터 캡처가 풀려 손잡이가 pointerup을 못 받고, 노드가 희미한 채 마우스를 따라다녔다.
  // 마우스는 버튼이 이미 떼어져 있으면(buttons === 0) 놓은 것으로 본다
  const dragMoveRef = useRef(handleDragMove);
  dragMoveRef.current = handleDragMove;
  useEffect(() => {
    if (dragId === null) return;
    const end = () => setDragId(null);
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.buttons === 0) { end(); return; }
      dragMoveRef.current(e.clientY);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    window.addEventListener('touchend', end);
    window.addEventListener('touchcancel', end);
    window.addEventListener('blur', end);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      window.removeEventListener('touchend', end);
      window.removeEventListener('touchcancel', end);
      window.removeEventListener('blur', end);
    };
  }, [dragId]);

  /** 레벨 구간에 따라 효율이 달라지는 컨텐츠(블루베리·메카베리)의 안내 — 구간별 배수만 보여 준다 */
  const tierTip = (c: ComboContent) => {
    const tiers = comboTiers(c);
    if (!tiers) return null;
    return (
      <>
        <div className="text-orange-200 font-semibold mb-0.5">레벨 구간별 효율</div>
        {tiers.map(t => (
          <div key={t.range} className="flex justify-between gap-4 text-gray-200">
            <span>{t.range}</span>
            <span className="text-right text-orange-300">{t.mult}</span>
          </div>
        ))}
      </>
    );
  };

  /** 그 자리에서 하나도 못 쓴 노드에 띄울 안내 — 레벨이 모자라거나 이미 만렙이다 */
  const unusableTip = (c: ComboContent, toLevel: number) =>
    toLevel >= MAX_LEVEL
      ? '만렙에 도달해 더 이용할 수 없습니다.'
      : `Lv.${comboMinLevel(c)} 미만 캐릭터는 이용할 수 없는 컨텐츠입니다.`;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4" onClick={onClose}>
      <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-xl p-5 w-full max-w-[440px] max-h-[92vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
        <p className="text-sm font-bold text-gray-800 dark:text-zinc-100 leading-tight mb-1">{longDateLabel(day)}</p>

        {/* 목록 — 한 줄 = 노드 하나(넣은 순서). 왼쪽 색 띠는 컨텐츠 색, 손잡이를 끌어 순서를 바꾼다.
            ⚠️ 목록의 자식 하나 = 블럭 하나. 드래그는 앞의 blocks.length개만 보고, 맨 끝 '컨텐츠 추가'는 블럭이 아니다 */}
        <div ref={listRef} className="flex flex-col gap-1.5 mt-2">
          {blocks.map(b => {
            const c = contentOf.get(b.id);
            if (!c) return null;
            const step = stepById.get(b.id);
            const units = toUnits(c, b.amount);
            // 수량을 넣었는데 하나도 못 쓴 자리 — 일부라도 썼으면(만렙 직전에 모자란 경우) 회색으로 바꾸지 않는다
            const unusable = !!step && step.leftUnits > 0 && step.usedUnits === 0;
            const color = unusable ? UNUSABLE_COLOR : c.color;
            // 이름 — 에픽 던전·몬파는 제목 뒤에 지역을 흐리게, 나머지는 노드에서 두 줄로 쓰던 이름을 한 줄로
            const [title, sub] = c.key === EPIC_KEY ? ['에픽 던전', c.short.split(' ')[0]]
              : c.key === MP_KEY ? comboNodeLabel(c).split('\n')
              : [comboNodeLabel(c).replace(/\n/g, ' '), undefined];
            // 수량 자리 — 에픽 던전은 단계, 몬파는 요일 + 횟수, 저금통은 일반·골드 + 개수
            const detail = c.key === EPIC_KEY
              ? c.short.split(' ')[1]
              : units > 0
                ? [c.key === MP_KEY ? (b.sunday ?? '평일·토') : null, boosterRareChance(c.key) != null ? rareLabel(b.rare === true) : null, unitsLabel(c, units)].filter(Boolean).join(' ')
                : '수량 입력';
            const tip = unusable && step ? unusableTip(c, step.toLevel) : tierTip(c);
            return (
              <div
                key={b.id}
                className={'flex items-stretch rounded-md border border-gray-200 dark:border-zinc-700 overflow-hidden transition-opacity ' + (dragId === b.id ? 'opacity-50' : '')}
                style={{ borderLeft: `4px solid ${color}`, backgroundColor: color + '0d' }}
              >
                {/* 손잡이 */}
                <span
                  onPointerDown={e => {
                    e.preventDefault();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    setDragId(b.id);
                  }}
                  className="w-6 shrink-0 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none select-none text-gray-300 dark:text-zinc-600"
                  title="끌어서 순서 바꾸기"
                >
                  <svg width="8" height="13" viewBox="0 0 8 13" fill="currentColor">
                    <circle cx="2" cy="2" r="1.2"/><circle cx="6" cy="2" r="1.2"/>
                    <circle cx="2" cy="6.5" r="1.2"/><circle cx="6" cy="6.5" r="1.2"/>
                    <circle cx="2" cy="11" r="1.2"/><circle cx="6" cy="11" r="1.2"/>
                  </svg>
                </span>

                {/* 본문 — 누르면 수정 */}
                <button onClick={() => onEdit(b)} className="flex-1 min-w-0 py-1.5 pr-1 flex items-center gap-2 text-left cursor-pointer group">
                  <img src={`/icons/${assetSlug(c.icon)}.png`} alt="" className="w-7 h-7 shrink-0 object-contain" />
                  <span className="flex-1 min-w-0 flex flex-col gap-0.5">
                    <span className={'text-[12px] font-semibold leading-tight truncate text-gray-800 dark:text-zinc-100 group-hover:text-orange-500 dark:group-hover:text-orange-400 transition-colors ' + (unusable ? 'line-through' : '')}>
                      {title}
                      {sub && <span className="ml-1 font-normal text-gray-400 dark:text-zinc-500">{sub}</span>}
                    </span>
                    <span className={'text-[11px] leading-tight ' + (units > 0 || c.key === EPIC_KEY ? 'text-gray-600 dark:text-zinc-300' : 'text-gray-400 dark:text-zinc-500') + (unusable ? ' line-through' : '')}>
                      {detail}
                    </span>
                  </span>
                  {/* 이 노드가 올린 경험치와 레벨 구간 — 하나도 못 쓴 노드는 비워 둔다 */}
                  {step && step.gainedExp > 0 && (
                    <span className="shrink-0 flex flex-col items-end gap-0.5 leading-tight">
                      <span className="text-[12px] font-bold text-orange-600 dark:text-orange-400 whitespace-nowrap">
                        {fmtNum(step.gainedExp)}
                        <span className="ml-1 text-[11px] text-orange-400 dark:text-orange-500">(+{((step.toLevel - step.fromLevel) * 100 + step.toPct - step.fromPct).toFixed(3)}%)</span>
                      </span>
                      <span className="text-[10px] text-gray-400 dark:text-zinc-500 whitespace-nowrap">
                        Lv.{step.fromLevel} {step.fromPct.toFixed(3)}% → Lv.{step.toLevel} {step.toPct.toFixed(3)}%
                      </span>
                    </span>
                  )}
                </button>

                {/* 안내(블루베리·메카베리 구간 효율, 못 쓰는 까닭) · 지우기 */}
                <span className="shrink-0 flex items-center gap-0.5 pr-1">
                  {tip && (
                    <TooltipWrapper tip={tip} className="block">
                      <span className="w-4 h-4 rounded-full flex items-center justify-center text-white text-[10px] font-bold leading-none cursor-help" style={{ backgroundColor: color }}>?</span>
                    </TooltipWrapper>
                  )}
                  <button
                    onClick={() => onRemove(b.id)}
                    className="w-5 h-6 flex items-center justify-center text-gray-400 hover:text-gray-700 dark:hover:text-zinc-200 transition-colors cursor-pointer text-[14px] leading-none"
                    aria-label={`${c.short} 지우기`}
                  >×</button>
                </span>
              </div>
            );
          })}

          {/* 맨 끝 — 다음 노드를 더하는 줄 */}
          <button
            onClick={onAdd}
            className="h-10 rounded-md border-2 border-dashed border-gray-300 dark:border-zinc-600 text-gray-400 dark:text-zinc-500 hover:border-orange-400 hover:text-orange-500 dark:hover:border-orange-400 dark:hover:text-orange-400 transition-colors cursor-pointer flex items-center justify-center gap-1"
          >
            <span className="text-base leading-none">+</span>
            <span className="text-[11px] leading-none">컨텐츠 추가</span>
          </button>
        </div>

        {/* 닫기 — 오른쪽 위 ×를 없애고 목록 아래에 둔다(노드 창의 '취소'와 같은 모양) */}
        <button
          onClick={onClose}
          className="mt-3 w-full h-9 rounded-lg border-2 border-gray-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 text-gray-600 dark:text-zinc-400 text-sm font-bold hover:border-gray-400 dark:hover:border-zinc-500 transition-colors cursor-pointer"
        >닫기</button>
      </div>
    </div>
  );
}
