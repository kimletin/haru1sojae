'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import CardHeader from '@/components/ui/CardHeader';
import SimNumInput from '@/components/expContents/SimNumInput';
import ComboBlockModal from '@/components/expContents/ComboBlockModal';
import ComboDayModal, { toUnits } from '@/components/expContents/ComboDayModal';
import ComboBarChart from '@/components/expContents/ComboBarChart';
import { assetSlug } from '@/lib/assetSlug';
import { LEVEL_EXP, MIN_LEVEL, MAX_LEVEL } from '@/data/levelExp';
import { BEYOND_MAX_LEVEL } from '@/data/levelRange';
import { MP_KEY, resolveCombo, type ComboContent } from '@/data/comboContents';
import {
  calendarKeys, isUsableKey, loadComboPlan, mpSundayChoicesFor, mpSundayFor, nextBlockId, planBlocksInOrder,
  saveComboPlan, shortDateLabel, todayKey, weekdayLabel, weekdayOf, type ComboDays,
} from '@/data/comboCalendar';
import { calcComboInOrder, type ComboRequest, type ComboStep } from '@/components/expContents/simMath';
import type { ComboBlock } from '@/types';

// 종합 계산기 — 오늘부터 28일 달력. 날짜를 누르면 그날 이용할 컨텐츠를 넣는 창(ComboDayModal)이 뜬다.
// 계산은 오늘부터 날짜 순서대로, 같은 날 안에서는 넣은 순서대로 이어서 한다(data/comboCalendar.ts).
// 계획은 캐릭터 슬롯마다 따로 저장한다(캐릭터가 없으면 저장하지 않는다). 시작 레벨·경험치·보약도 캐릭터 슬롯 값을 따른다.

interface Props {
  /** 시작 레벨·경험치 칸을 채우는 캐릭터 값 — 슬롯별로 API에서 온다 */
  charLevel: number;
  hasCharacter: boolean;
  todayExpRate?: number | null;
  slotKey?: number;
  /** 버닝 BEYOND MAX 켜짐 여부(저장하지 않는다) */
  beyond: boolean;
  onBeyondChange: (beyond: boolean) => void;
  /** 캐릭터 API로 받은 보약 % — 에픽 던전·몬스터파크 노드가 '자동'이면 이 값을 따라간다 */
  epicBonus: number;
  mpBonus: number;
}

/** 노드를 넣거나 고칠 때 창이 돌려주는 선택값 */
type BlockParams = Pick<ComboBlock, 'zone' | 'stage' | 'bonus' | 'sunday' | 'hunt' | 'mobLevel' | 'rare' | 'potion'>;

export default function ComboSimulator({ charLevel, hasCharacter, todayExpRate, slotKey, beyond, onBeyondChange, epicBonus, mpBonus }: Props) {
  const [level, setLevel] = useState(hasCharacter ? String(charLevel) : '');
  const [expPct, setExpPct] = useState('');

  // 날짜·저장본은 브라우저에서만 읽는다(서버 그림과 어긋나지 않게 마운트 뒤에 채운다)
  const [today, setToday] = useState<string | null>(null);
  // 계획을 담는 자리 — 캐릭터가 있으면 그 슬롯, 없으면 null(저장하지 않음)
  const planSlot = hasCharacter ? (slotKey ?? 0) : null;
  const [days, setDaysState] = useState<ComboDays>({});
  useEffect(() => {
    const t = todayKey();
    // 오늘 이전 날짜의 계획은 지운다(지난 날은 달력에 없다). 슬롯을 바꾸면 그 캐릭터의 계획을 다시 읽는다
    const d = Object.fromEntries(Object.entries(loadComboPlan(planSlot)).filter(([k]) => k >= t));
    setToday(t);
    setDaysState(d);
    daysRef.current = d;
    saveComboPlan(planSlot, d);
    setOpenDay(null);
  }, [planSlot]); // eslint-disable-line react-hooks/exhaustive-deps
  const daysRef = useRef(days);
  daysRef.current = days;
  const setDays = (fn: (d: ComboDays) => ComboDays) => {
    const next = fn(daysRef.current);
    daysRef.current = next;
    setDaysState(next);
    saveComboPlan(planSlot, next);
  };
  const setDayBlocks = (day: string, blocks: ComboBlock[]) =>
    setDays(d => {
      const next = { ...d };
      if (blocks.length) next[day] = blocks; else delete next[day];
      return next;
    });

  // 시작 경험치·레벨은 슬롯의 API 값으로 채운다 — 오늘 경험치가 갱신되면 따라가고, 슬롯을 바꾸면 그 캐릭터 레벨로 돌아간다
  useEffect(() => {
    if (todayExpRate != null) setExpPct(todayExpRate.toFixed(3));
  }, [todayExpRate]);
  useEffect(() => {
    setLevel(hasCharacter ? String(charLevel) : '');
  }, [slotKey, charLevel, hasCharacter]);

  const lv = parseInt(level);
  const pct = parseFloat(expPct);

  let reason: string | null = null;
  if (level === '' || isNaN(lv)) reason = '레벨을 입력해주세요';
  else if (lv < MIN_LEVEL || lv > MAX_LEVEL - 1) reason = '레벨이 올바르지 않아요';
  else if (!LEVEL_EXP[lv]) reason = '아직 수치가 없는 레벨이에요';
  else if (expPct !== '' && (isNaN(pct) || pct < 0 || pct > 100)) reason = '경험치%가 올바르지 않아요';

  // 계산할 노드(오늘부터 28일, 날짜 순 → 넣은 순). 몬파 요일은 날짜로 맞춘 값
  const ordered = useMemo(() => (today ? planBlocksInOrder(days, today) : []), [days, today]);
  const contentOf = useMemo(() => {
    const m = new Map<number, ComboContent>();
    for (const { block } of ordered) {
      const c = resolveCombo(block, { epic: epicBonus, mp: mpBonus });
      if (c) m.set(block.id, c);
    }
    return m;
  }, [ordered, epicBonus, mpBonus]);

  const result = useMemo(() => {
    if (reason) return null;
    const reqs: ComboRequest[] = [];
    for (const { block } of ordered) {
      const c = contentOf.get(block.id);
      if (c) reqs.push({ id: block.id, content: c, units: toUnits(c, block.amount) });
    }
    return calcComboInOrder(lv, Math.min(100, Math.max(0, pct || 0)), reqs, beyond);
  }, [reason, lv, pct, beyond, ordered, contentOf]);

  const stepById = useMemo(() => new Map((result?.steps ?? []).map(s => [s.id, s])), [result]);
  // 날짜마다 그날 마지막 노드를 마친 결과
  const dayEnd = useMemo(() => {
    const m = new Map<string, ComboStep>();
    for (const { day, block } of ordered) {
      const s = stepById.get(block.id);
      if (s) m.set(day, s);
    }
    return m;
  }, [ordered, stepById]);

  // 날짜 창(openDay)과 그 위의 노드 창(editor). editor.id가 null이면 새로 넣는 중, key가 null이면 컨텐츠부터 고르는 중
  const [openDay, setOpenDay] = useState<string | null>(null);
  const [editor, setEditor] = useState<{ key: string | null; id: number | null } | null>(null);
  const dayBlocks = useMemo(
    () => (openDay ? (days[openDay] ?? []).filter(b => isUsableKey(b.key)).map(b => (b.key === MP_KEY ? { ...b, sunday: mpSundayFor(openDay, b.sunday) } : b)) : []),
    [days, openDay],
  );
  const editorBlock = editor?.id != null ? dayBlocks.find(b => b.id === editor.id) : undefined;

  const applyEditor = (key: string, amount: string, params: BlockParams) => {
    if (!editor || !openDay) return;
    const list = days[openDay] ?? [];
    // 고치는 중이면 컨텐츠도 바꿀 수 있다 — 바꾸면 이전 컨텐츠의 선택값이 남지 않게 새로 짠다
    if (editor.id == null) setDayBlocks(openDay, [...list, { id: nextBlockId(days), key, amount, ...params }]);
    else setDayBlocks(openDay, list.map(b => (b.id === editor.id ? { id: b.id, key, amount, ...params } : b)));
    setEditor(null);
  };

  const toggleBtn = (on: boolean, disabled = false) =>
    'px-2 py-0 h-[24px] text-[12px] font-medium rounded border-2 transition-colors ' +
    (disabled
      ? 'opacity-40 cursor-not-allowed bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400'
      : 'cursor-pointer ' + (on
        ? 'bg-orange-500 border-orange-500 text-white'
        : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400 hover:border-orange-400 dark:hover:border-orange-400'));

  const hasPlan = ordered.length > 0;

  return (
    // 달력 카드(전체 폭) 아래에 막대그래프 카드 — 달력이 넓어야 칸이 읽혀 PC에서도 위아래로 쌓는다(2026-12-31)
    <div className="flex flex-col gap-4">
    <div className="w-full bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col">
      <CardHeader title="종합 계산기" className="shrink-0" />
      <div className="p-4 flex flex-col gap-3">
        {/* 현재 상태 */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">시작 레벨</span>
            <SimNumInput value={level} onChange={setLevel} unit="레벨" pad="7" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">시작 경험치</span>
            <SimNumInput value={expPct} onChange={setExpPct} decimal unit="%" pad="4" placeholder="0.000" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">버닝</span>
            <button
              onClick={() => onBeyondChange(!beyond)}
              disabled={lv >= BEYOND_MAX_LEVEL}
              className={toggleBtn(beyond, lv >= BEYOND_MAX_LEVEL)}
            >버닝 BEYOND MAX</button>
          </div>
        </div>

        {/* 초기화 — 계획 전체를 지운다 */}
        <div className="border-t border-gray-100 dark:border-zinc-700 pt-3 flex items-center">
          <button
            onClick={() => setDays(() => ({}))}
            disabled={!hasPlan}
            className={'ml-auto ' + toggleBtn(false, !hasPlan)}
          >초기화</button>
        </div>

        {/* 28일 달력 — 오늘부터 7칸씩 4줄. 칸 맨 위에 날짜·요일, 아래에 그날 넣은 아이콘과 그날 끝 결과 */}
        {today && (
          <div className="grid grid-cols-7 gap-1">
            {calendarKeys(today).map(k => {
              const list = (days[k] ?? []).filter(b => isUsableKey(b.key));
              const end = dayEnd.get(k);
              const isSun = weekdayOf(k) === 0;
              return (
                <button
                  key={k}
                  onClick={() => setOpenDay(k)}
                  className={
                    'min-w-0 min-h-[72px] lg:min-h-[84px] p-1 rounded-md border-2 flex flex-col items-center gap-0.5 transition-colors cursor-pointer ' +
                    // 항목을 넣은 날은 옅은 주황 배경 + 주황 테두리(예전엔 테두리가 오늘 표시였다 — 2026-12-31 바꿈)
                    (list.length > 0
                      ? 'bg-orange-50 dark:bg-orange-900/20 border-orange-400 dark:border-orange-500'
                      : 'border-gray-100 dark:border-zinc-700 hover:border-orange-300 dark:hover:border-orange-600')
                  }
                >
                  <span className="text-[9px] lg:text-[11px] leading-none whitespace-nowrap text-gray-500 dark:text-zinc-400">
                    {shortDateLabel(k)} <span className={isSun ? 'text-red-500 dark:text-red-400' : ''}>{weekdayLabel(k)}</span>
                  </span>
                  {/* 아이콘 — 모바일 2개·PC 4개까지, 넘치면 +N */}
                  {list.length > 0 && (
                    <span className="flex flex-wrap items-center justify-center gap-0.5">
                      {list.slice(0, 4).map((b, i) => {
                        const c = contentOf.get(b.id) ?? resolveCombo(b, { epic: epicBonus, mp: mpBonus });
                        if (!c) return null;
                        return <img key={b.id} src={`/icons/${assetSlug(c.icon)}.png`} alt="" className={'w-4 h-4 lg:w-5 lg:h-5 object-contain' + (i >= 2 ? ' hidden lg:inline' : '')} />;
                      })}
                      {list.length > 2 && <span className="lg:hidden text-[9px] leading-none text-gray-500 dark:text-zinc-400">+{list.length - 2}</span>}
                      {list.length > 4 && <span className="hidden lg:inline text-[10px] leading-none text-gray-500 dark:text-zinc-400">+{list.length - 4}</span>}
                    </span>
                  )}
                  {end && (
                    <span className="mt-auto flex flex-col items-center leading-tight">
                      <span className="text-[9px] lg:text-[11px] font-bold text-gray-800 dark:text-zinc-100">Lv.{end.toLevel}</span>
                      <span className="text-[8px] lg:text-[10px] text-gray-500 dark:text-zinc-400">{end.toPct.toFixed(3)}%</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {openDay && (
        <ComboDayModal
          day={openDay}
          blocks={dayBlocks}
          contentOf={contentOf}
          stepById={stepById}
          childOpen={editor != null}
          onReorder={next => setDayBlocks(openDay, next)}
          onRemove={id => setDayBlocks(openDay, (days[openDay] ?? []).filter(b => b.id !== id))}
          onEdit={b => setEditor({ key: b.key, id: b.id })}
          onAdd={() => setEditor({ key: null, id: null })}
          onClose={() => { setEditor(null); setOpenDay(null); }}
        />
      )}
      {openDay && editor && (
        <ComboBlockModal
          initialKey={editor.key}
          initialAmount={editorBlock?.amount ?? ''}
          initialBlock={editorBlock}
          // 사냥은 뺐지만 창이 받는 값이라 넘긴다 — 지금 적은 시작 값
          huntFrom={{ lv: level, pct: expPct }}
          level={Number.isFinite(lv) && lv > 0 ? lv : charLevel}
          beyond={beyond}
          epicBonus={epicBonus}
          mpBonus={mpBonus}
          editing={editor.id != null}
          mpSundayChoices={mpSundayChoicesFor(openDay)}
          onApply={applyEditor}
          onClose={() => setEditor(null)}
        />
      )}
    </div>

    <div className="w-full flex flex-col">
      <ComboBarChart result={result} reason={reason} empty={!hasPlan} />
    </div>
    </div>
  );
}
