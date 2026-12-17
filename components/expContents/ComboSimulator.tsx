'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import CardHeader from '@/components/ui/CardHeader';
import { fmtNum } from '@/components/ui/Num';
import TooltipWrapper from '@/components/ui/TooltipWrapper';
import SimNumInput from '@/components/expContents/SimNumInput';
import ComboBlockModal from '@/components/expContents/ComboBlockModal';
import ComboBarChart from '@/components/expContents/ComboBarChart';
import { assetSlug } from '@/lib/assetSlug';
import { LEVEL_EXP, MIN_LEVEL, MAX_LEVEL } from '@/data/levelExp';
import { BEYOND_MAX_LEVEL } from '@/data/levelRange';
import { rareLabel } from '@/data/boosterItems';
import { EPIC_KEY, HUNT_KEY, MP_KEY, boosterRareChance, comboMinLevel, comboNodeLabel, comboTiers, isKnownComboKey, resolveCombo, type ComboContent } from '@/data/comboContents';
import { calcComboInOrder, type ComboRequest } from '@/components/expContents/simMath';
import type { ComboBlock } from '@/types';

interface Props {
  /** 시작 레벨·경험치 칸을 채우는 캐릭터 값 — 슬롯별로 API에서 온다 */
  charLevel: number;
  hasCharacter: boolean;
  todayExpRate?: number | null;
  slotKey?: number;
  /** 쌓아 둔 노드 목록(이용 순서대로, 저장하지 않는다) */
  blocks: ComboBlock[];
  onBlocksChange: (blocks: ComboBlock[]) => void;
  /** 버닝 BEYOND MAX 켜짐 여부(저장하지 않는다) */
  beyond: boolean;
  onBeyondChange: (beyond: boolean) => void;
  /** 캐릭터 API로 받은 보약 % — 에픽 던전·몬스터파크 노드가 '자동'이면 이 값을 따라간다 */
  epicBonus: number;
  mpBonus: number;
}

/** 노드를 넣거나 고칠 때 창이 돌려주는 선택값(에픽 던전·몬스터파크만) */
type BlockParams = Pick<ComboBlock, 'zone' | 'stage' | 'bonus' | 'sunday' | 'hunt' | 'mobLevel' | 'rare' | 'potion'>;

/** 하나도 못 쓰는 자리의 노드 색 — 라이트·다크 양쪽에서 읽히는 중간 명도 */
const UNUSABLE_COLOR = '#9ca3af';

// 노드는 정사각형(`aspect-square`)이다 — 폭은 한 줄에 둘~다섯 개가 들어가도록 칸이 나눠 가지고,
// 높이는 그 폭을 따라간다. 높이를 px로 고정하면 화면 폭에 따라 직사각형이 된다.

// 쌓아 둔 블럭(ComboBlock)은 캐릭터 슬롯의 입력값에 저장된다 — 여기서는 받아서 보여 주고 바뀐 목록을 돌려줄 뿐이다
type Block = ComboBlock;

/** 쌓아 둔 블럭 → 계산기에 먹일 요청(순서 그대로) */
function toRequests(blocks: Block[], contentOf: Map<number, ComboContent>): ComboRequest[] {
  const reqs: ComboRequest[] = [];
  for (const b of blocks) {
    const c = contentOf.get(b.id);
    if (c) reqs.push({ id: b.id, content: c, units: toUnits(c, b.amount) });
  }
  return reqs;
}

/** 입력칸에 적은 수 → 최소 단위 수(잠수맵은 5초 틱). 빈칸·헛값은 0 */
function toUnits(c: ComboContent, raw: string): number {
  // 에픽 던전·사냥은 횟수를 받지 않고 늘 1회다 — 예전에 다른 수로 저장된 노드가 있어도 1로 센다
  if (c.key === EPIC_KEY || c.key === HUNT_KEY) return 1;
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

export default function ComboSimulator({ charLevel, hasCharacter, todayExpRate, slotKey, blocks: savedBlocks, onBlocksChange, beyond, onBeyondChange, epicBonus, mpBonus }: Props) {
  const [level, setLevel] = useState(hasCharacter ? String(charLevel) : '');
  const [expPct, setExpPct] = useState('');

  // 지금은 없는 컨텐츠(끝난 이벤트 등)의 키는 걸러 읽는다. ⚠️ 칸 수와 blocks 길이가 어긋나면 드래그가 엉뚱한 자리로
  // 옮기므로 화면에 그리지 않는 항목이 blocks에 남아 있으면 안 된다. 걸러진 항목은 다음에 바뀔 때 저장에서도 빠진다
  const blocks = useMemo(() => savedBlocks.filter(b => isKnownComboKey(b.key)), [savedBlocks]);
  // 노드마다의 컨텐츠 — 에픽 던전·몬파는 고른 지역·단계·보약으로 만든다(보약이 '자동'이면 지금 API 값)
  const contentOf = useMemo(() => {
    const m = new Map<number, ComboContent>();
    for (const b of blocks) {
      const c = resolveCombo(b, { epic: epicBonus, mp: mpBonus });
      if (c) m.set(b.id, c);
    }
    return m;
  }, [blocks, epicBonus, mpBonus]);
  // 드래그 중 포인터 이벤트가 렌더보다 빨리 와도 최신 목록 위에서 고치도록 ref로 한 번 더 든다
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  const setBlocks = (update: (prev: Block[]) => Block[]) => {
    const next = update(blocksRef.current);
    blocksRef.current = next;
    onBlocksChange(next);
  };

  // 시작 경험치·레벨은 슬롯의 API 값으로 채운다 — 오늘 경험치가 갱신되면 따라가고, 슬롯을 바꾸면 그 캐릭터 레벨로 돌아온다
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

  // 블럭을 옮기거나 수량을 고치면 바로 다시 센다 — 순서를 바꿔 가며 견주는 게 이 화면의 목적이라
  // '계산하기' 버튼을 두지 않는다(계산은 레벨 수만큼 도는 정도라 순식간이다)
  const result = useMemo(() => {
    if (reason) return null;
    return calcComboInOrder(lv, Math.min(100, Math.max(0, pct || 0)), toRequests(blocks, contentOf), beyond);
  }, [reason, lv, pct, beyond, blocks, contentOf]);

  const stepById = useMemo(() => new Map((result?.steps ?? []).map(s => [s.id, s])), [result]);

  // 노드를 넣거나 고치는 창. id가 null이면 새로 넣는 중, key가 null이면 컨텐츠부터 고르는 중(+ 상자)
  const [editor, setEditor] = useState<{ key: string | null; id: number | null } | null>(null);
  const editorBlock = editor?.id != null ? blocks.find(b => b.id === editor.id) : undefined;
  const editorAmount = editorBlock?.amount ?? '';

  // id는 같은 목록 안에서만 겹치지 않으면 된다 — 저장된 것의 최댓값 다음 수
  const addBlock = (key: string, amount: string, params: BlockParams) =>
    setBlocks(prev => [...prev, { id: prev.reduce((m, b) => Math.max(m, b.id), 0) + 1, key, amount, ...params }]);
  const removeBlock = (id: number) => setBlocks(prev => prev.filter(b => b.id !== id));
  const applyEditor = (key: string, amount: string, params: BlockParams) => {
    if (!editor) return;
    // 고치는 중이면 컨텐츠도 바꿀 수 있다 — 창에서 다른 걸 고르면 그 자리의 컨텐츠가 바뀐다
    // 컨텐츠를 바꾸면 이전 컨텐츠의 선택값이 남지 않게 새로 짠다
    if (editor.id == null) addBlock(key, amount, params);
    else setBlocks(prev => prev.map(b => b.id === editor.id ? { id: b.id, key, amount, ...params } : b));
    setEditor(null);
  };
  const move = (from: number, to: number) => setBlocks(prev => {
    const next = [...prev];
    const [moved] = next.splice(from, 1);
    next.splice(to, 0, moved);
    return next;
  });

  // 블럭 순서 바꾸기 — 캐릭터 슬롯과 같은 포인터 이벤트라 모바일에서도 된다.
  // 손잡이에서만 시작해 페이지 스크롤을 막지 않는다
  const listRef = useRef<HTMLDivElement>(null);
  const [dragId, setDragId] = useState<number | null>(null);
  const handleDragMove = (clientY: number) => {
    if (dragId === null || !listRef.current) return;
    const from = blocks.findIndex(b => b.id === dragId);
    if (from < 0) return;
    // ⚠️ 목록의 자식 하나 = 블럭 하나(블럭 + 그 아래 연결선을 한 겹으로 싼다).
    //    연결선을 형제로 풀어 놓으면 여기 index와 blocks의 index가 어긋난다
    // 마지막 칸은 '컨텐츠 추가'라 블럭이 아니다 — 앞의 blocks.length개만 본다
    const cells = (Array.from(listRef.current.children) as HTMLElement[]).slice(0, blocks.length);
    // 한 열로 쌓여 있으므로 칸의 세로 가운데를 넘었는지만 본다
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

  const toggleBtn = (on: boolean, disabled = false) =>
    'px-2 py-0 h-[24px] text-[12px] font-medium rounded border-2 transition-colors ' +
    (disabled
      ? 'opacity-40 cursor-not-allowed bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400'
      : 'cursor-pointer ' + (on
        ? 'bg-orange-500 border-orange-500 text-white'
        : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400 hover:border-orange-400 dark:hover:border-orange-400'));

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
    // 왼쪽 카드(입력·노드·결과) + 오른쪽 막대그래프 카드. 모바일·태블릿은 위아래로 쌓는다
    // 노드가 없으면 결과 카드가 안내 한 줄뿐이라 왼쪽 카드 높이까지 늘린다(lg~). 노드가 생기면 각자 제 높이
    <div className={'flex flex-col lg:flex-row gap-4 ' + (blocks.length === 0 ? 'lg:items-stretch' : 'lg:items-start')}>
    <div className="w-full lg:flex-1 lg:min-w-0 bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col">
      <CardHeader title="종합 계산기" className="shrink-0" />
      <div className="p-4 flex flex-col gap-3">
        <p className="text-[10px] text-gray-400 dark:text-zinc-500 leading-relaxed">
          컨텐츠를 선택해 이용할 순서대로 쌓으면 도달하는 레벨을 보여 줍니다.
        </p>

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

        {/* 쌓은 블럭 */}
        <div className="border-t border-gray-100 dark:border-zinc-700 pt-3 flex flex-col gap-2">
          <div className="flex items-center gap-1">
            <span className="text-sm font-bold text-orange-500 dark:text-orange-400">레벨업 루트</span>
            <TooltipWrapper tip={<>각 컨텐츠 경험치는 레벨 구간마다<br />효율이 다를 수 있으므로<br />손잡이를 끌어 순서를 바꿔 보세요</>}>
              <span className="w-3.5 h-3.5 rounded-full border border-gray-300 dark:border-zinc-600 text-gray-400 dark:text-zinc-500 text-[9px] font-bold flex items-center justify-center cursor-help">?</span>
            </TooltipWrapper>
            <button
              onClick={() => setBlocks(() => [])}
              disabled={blocks.length === 0}
              className={'ml-auto ' + toggleBtn(false, blocks.length === 0)}
            >초기화</button>
          </div>

          {/* 노드 체인 — 아래로 쭉(노드 아래에 세로 연결선).
              ⚠️ 칸 하나 = 블럭 하나(노드 + 그 뒤 연결선). 연결선을 형제로 풀면 드래그의 index가 어긋난다
                 — 드래그는 앞의 blocks.length개만 보고, 맨 끝 '컨텐츠 추가'는 블럭이 아니다 */}
          {/* w-fit mx-auto — 노드와 오른쪽 값을 합친 덩어리째 카드 가운데에 둔다(노드는 그 덩어리 안에서 왼쪽 정렬) */}
          <div ref={listRef} className="grid grid-cols-1 w-fit mx-auto">
            {blocks.map((b, i) => {
                  const c = contentOf.get(b.id);
                  if (!c) return null;
                  const step = stepById.get(b.id);
                  const units = toUnits(c, b.amount);
                  // 수량을 넣었는데 하나도 못 쓴 자리 — 일부라도 썼으면(만렙 직전에 모자란 경우) 회색으로 바꾸지 않는다
                  const unusable = !!step && step.leftUnits > 0 && step.usedUnits === 0;
                  // 못 쓰는 자리는 노드 색을 회색으로 — 흐림 처리를 하면 어떤 컨텐츠인지 안 읽힌다
                  const nodeColor = unusable ? UNUSABLE_COLOR : c.color;
                  // 수량 줄 자리에 따로 보여 줄 글자가 있는 컨텐츠 — [이름, 아랫줄]. 에픽 던전은 short가 '지역 N단계'(지역 이름에는 공백이 없다), 사냥은 sub가 구간
                  // 사냥은 구간 대신 그 구간이 주는 경험치(`30.53조`)를 보여 준다 — 표의 모든 레벨이 같은 값이라 아무 칸이나 읽는다
                  const stacked = c.key === EPIC_KEY ? (([zone, stage]) => [`에픽 던전\n${zone}`, stage])(c.short.split(' ')) : c.key === HUNT_KEY ? [c.short, fmtNum(Object.values(c.table)[0] ?? 0)] : null;
                  // 귀퉁이 탭의 안내 — 못 쓰는 자리면 그 까닭, 아니면(블루베리·메카베리) 레벨 구간별 효율. 없으면 탭도 없다
                  const cornerTip = unusable && step ? unusableTip(c, step.toLevel) : tierTip(c);
                  return (
                    <div key={b.id} className="flex flex-col items-start">
                      {/* 첫 노드 위에도 연결선을 붙인다 — 칸 안에 두어야 드래그가 보는 children 수가 그대로다 */}
                      {i === 0 && (
                        <div className="shrink-0 w-[108px] h-6 flex justify-center">
                          <div className="w-0.5 h-full bg-gray-200 dark:bg-zinc-600" />
                        </div>
                      )}
                      {/* 노드(왼쪽) + 그 노드가 올린 경험치·레벨 구간(오른쪽). 연결선은 아래 노드 폭에 맞춰 왼쪽에 둔다 */}
                      <div className="flex items-center gap-3">
                      {/* 노드 — 색 띠(손잡이·지우기) + 본문(누르면 수정) */}
                      <div
                        className={
                          'w-[108px] shrink-0 min-w-0 aspect-square rounded-md border-2 overflow-hidden flex flex-col transition-opacity ' +
                          (dragId === b.id ? 'opacity-50' : '')
                        }
                        style={{ borderColor: nodeColor, backgroundColor: nodeColor + '14' }}
                      >
                        <div className="h-4 flex items-center justify-between pl-1 pr-0.5" style={{ backgroundColor: nodeColor }}>
                          <span
                            onPointerDown={e => {
                              e.preventDefault();
                              e.currentTarget.setPointerCapture(e.pointerId);
                              setDragId(b.id);
                            }}
                            className="flex-1 h-full flex items-center cursor-grab active:cursor-grabbing touch-none select-none text-white/70"
                            title="끌어서 순서 바꾸기"
                          >
                            <svg width="13" height="8" viewBox="0 0 13 8" fill="currentColor">
                              <circle cx="2" cy="2" r="1.2"/><circle cx="6.5" cy="2" r="1.2"/><circle cx="11" cy="2" r="1.2"/>
                              <circle cx="2" cy="6" r="1.2"/><circle cx="6.5" cy="6" r="1.2"/><circle cx="11" cy="6" r="1.2"/>
                            </svg>
                          </span>
                          <button
                            onClick={() => removeBlock(b.id)}
                            className="px-1 text-white/70 hover:text-white transition-colors cursor-pointer text-[12px] leading-none"
                            aria-label={`${c.short} 노드 지우기`}
                          >×</button>
                        </div>
                        {/* 본문 — 하나도 못 쓰는 자리면 노드 색을 회색으로 바꾸고 오른쪽 아래에 안내 버튼을 얹는다(가운데는 이름이 가려진다).
                            안내 버튼은 본문 버튼의 자식이 아니라 형제다(버튼 안에 버튼을 넣을 수 없다) */}
                        <div className="relative flex-1 min-h-0 flex">
                        <button
                          onClick={() => setEditor({ key: b.key, id: b.id })}
                          className={
                            'flex-1 w-full px-1 py-1 flex flex-col items-center justify-center gap-0.5 cursor-pointer group'
                          }
                        >
                          <img src={`/icons/${assetSlug(c.icon)}.png`} alt="" className="w-7 h-7 shrink-0 object-contain" />
                          <span className={'w-full text-[11px] leading-tight text-center line-clamp-2 whitespace-pre-line text-gray-700 dark:text-zinc-300 group-hover:text-orange-500 dark:group-hover:text-orange-400 transition-colors ' + (unusable ? 'line-through' : '')}>
                            {c.key === EPIC_KEY || c.key === MP_KEY ? (
                              // 에픽 던전·몬스터파크는 제목 아래 지역을 한 톤 흐리게 — 무슨 컨텐츠인지(제목)가 먼저 읽히게
                              (([title, zone]) => (
                                <>
                                  {title}
                                  {'\n'}
                                  <span className="text-gray-400 dark:text-zinc-500 group-hover:text-orange-500 dark:group-hover:text-orange-400 transition-colors">{zone}</span>
                                </>
                              ))((stacked ? stacked[0] : comboNodeLabel(c)).split('\n'))
                            ) : stacked ? stacked[0] : comboNodeLabel(c)}
                          </span>
                          {/* 에픽 던전(단계)·사냥(경험치)은 횟수를 받지 않아 수량 줄 자리에 그것을 같은 모양으로 둔다 */}
                          {stacked ? (
                            <span className={'text-[12px] font-bold text-gray-800 dark:text-zinc-100' + (unusable ? ' line-through' : '')}>
                              {stacked[1]}
                            </span>
                          ) : (
                            <span className={'text-[12px] font-bold ' + (units > 0 ? 'text-gray-800 dark:text-zinc-100' : 'text-gray-400 dark:text-zinc-500') + (unusable ? ' line-through' : '')}>
                              {/* 몬스터파크는 요일(평일·토 / 일요일 / 썬데이)을 횟수 왼쪽에 — 같은 지역도 요일에 따라 경험치가 다르다 */}
                              {c.key === MP_KEY && units > 0 && (
                                <span className="mr-1 text-[10px] font-medium text-gray-500 dark:text-zinc-400">{b.sunday ?? '평일·토'}</span>
                              )}
                              {/* 골드리치의 저금통은 일반·골드(플라잉 골드 머니)를 같은 자리에 — 1개당 경험치가 다르다 */}
                              {boosterRareChance(c.key) != null && units > 0 && (
                                <span className="mr-1 text-[10px] font-medium text-gray-500 dark:text-zinc-400">{rareLabel(b.rare === true)}</span>
                              )}
                              {units > 0 ? unitsLabel(c, units) : '수량 입력'}
                            </span>
                          )}
                        </button>
                        {cornerTip && (
                          // 모서리에 딱 붙는 귀퉁이 탭 — 노드 색을 그대로 써 노드의 일부처럼 보이고, 안쪽 위 모서리만 둥글린다
                          <div className="absolute right-0 bottom-0 pointer-events-none">
                            <TooltipWrapper tip={cornerTip} className="block pointer-events-auto">
                              <span
                                className="w-[18px] h-[18px] rounded-tl-md flex items-center justify-center text-white text-[11px] font-bold leading-none cursor-help"
                                style={{ backgroundColor: nodeColor }}
                              >?</span>
                            </TooltipWrapper>
                          </div>
                        )}
                        </div>
                      </div>

                      {/* 이 노드가 올린 경험치와 레벨 구간 — 하나도 못 쓴 노드는 올린 게 없어 비워 둔다 */}
                      {/* 폭을 고정한 칸은 늘 그린다 — 안 그러면 값이 생기고 사라질 때마다 전체 폭이 바뀌어 가운데 정렬된 덩어리가 좌우로 흔들린다 */}
                      <div className="w-[190px] shrink-0 leading-tight">
                        {step && step.gainedExp > 0 && (
                          <>
                            <div className="text-[12px] font-bold text-orange-600 dark:text-orange-400">
                              {fmtNum(step.gainedExp)}
                              <span className="ml-1 font-bold text-orange-400 dark:text-orange-500">
                                (+{((step.toLevel - step.fromLevel) * 100 + step.toPct - step.fromPct).toFixed(3)}%)
                              </span>
                            </div>
                            <div className="mt-0.5 text-[10px] text-gray-400 dark:text-zinc-500 whitespace-nowrap">
                              <span className="text-[12px] text-gray-900 dark:text-zinc-100">Lv.{step.fromLevel}</span> {step.fromPct.toFixed(3)}% → <span className="text-[12px] text-gray-900 dark:text-zinc-100">Lv.{step.toLevel}</span> {step.toPct.toFixed(3)}%
                            </div>
                          </>
                        )}
                      </div>
                      </div>

                      {/* 노드 사이 — 노드 아래 세로 연결선(노드 폭에 맞춰 노드 가운데 아래). 구간 값은 노드 오른쪽에 있다 */}
                      <div className="shrink-0 w-[108px] h-6 flex justify-center">
                        <div className="w-0.5 h-full bg-gray-200 dark:bg-zinc-600" />
                      </div>
                    </div>
                  );
            })}

            {/* 맨 끝 빈 상자 — 다음 노드를 더하는 자리 */}
            <div className="flex flex-col items-start">
              <button
                onClick={() => setEditor({ key: null, id: null })}
                className="w-[108px] min-w-0 aspect-square rounded-md border-2 border-dashed border-gray-300 dark:border-zinc-600 text-gray-400 dark:text-zinc-500 hover:border-orange-400 hover:text-orange-500 dark:hover:border-orange-400 dark:hover:text-orange-400 transition-colors cursor-pointer flex flex-col items-center justify-center gap-0.5"
              >
                <span className="text-lg leading-none">+</span>
                <span className="text-[10px] leading-none">컨텐츠 추가</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {editor && (
        <ComboBlockModal
          initialKey={editor.key}
          initialAmount={editorAmount}
          initialBlock={editorBlock}
          // 사냥의 시작(고정) — 지금 쌓인 노드를 다 했을 때의 최종 위치(노드가 없으면 계산기에 적은 현재 값과 같다).
          // 화면 표기용으로 반올림하지 않고 정확한 값을 그대로 넘긴다. 결과가 없으면 적어 둔 값
          huntFrom={result ? { lv: String(result.finalLevel), pct: String(result.finalPct) } : { lv: level, pct: expPct }}
          level={Number.isFinite(lv) && lv > 0 ? lv : charLevel}
          beyond={beyond}
          epicBonus={epicBonus}
          mpBonus={mpBonus}
          editing={editor.id != null}
          onApply={applyEditor}
          onClose={() => setEditor(null)}
        />
      )}
    </div>

    <div className="w-full lg:flex-1 lg:min-w-0 flex flex-col">
      <ComboBarChart result={result} reason={reason} empty={blocks.length === 0} />
    </div>
    </div>
  );
}
