'use client';

// 종합 계산의 노드 하나를 넣거나 고치는 창.
// 좁은 칸에 입력을 욱여넣지 않으려고 창을 띄운다 — 노드 안에 입력칸을 두면 모바일에서 16px 글자를
// scale-75로 줄여 쓰는 꼼수라 손가락으로 치기 좁고, 노드를 끌어 옮길 때 입력칸을 건드리기도 쉽다.
// 컨텐츠마다 받을 것이 다르다 — 에픽 던전은 지역·단계·보약, 몬스터파크는 지역·요일·보약(보약은 캐릭터 정보의 API 값을 미리 채운다).
// 더 받을 것이 생기면 여기에 칸을 더한다.

import { useEffect, useRef, useState } from 'react';
import { assetSlug } from '@/lib/assetSlug';
import { lockScroll, unlockScroll } from '@/lib/scrollLock';
import { LEVEL_EXP, MIN_LEVEL } from '@/data/levelExp';
import { MAX_LEVEL } from '@/data/levelRange';
import SimNumInput from '@/components/expContents/SimNumInput';
import RareMobButtons from '@/components/expContents/RareMobButtons';
import { MONSTER_EXP } from '@/data/monsterExp';
import { fmtNum } from '@/components/ui/Num';
import {
  COMBO_PICKER, EPIC_KEY, GROWTH_CHOICES, GROWTH_KEY, HUNT_KEY, MP_KEY, EPIC_STAGES, SUNDAY_TYPES,
  comboLabel, comboMinLevel, isBoosterKey, boosterRareChance, isEpicZone, isMpZone, isParamKey, parseHunt, resolveCombo,
} from '@/data/comboContents';
import { EPIC_DUNGEON_ZONES, epicZoneShortLabel, getEpicDungeonZone } from '@/data/epicDungeonZones';
import { MONSTER_PARK_ZONES, getMonsterParkZone } from '@/data/monsterPark';
import type { ComboBlock, EpicDungeonZone, SundayType } from '@/types';

interface Props {
  /** 고르고 들어온 컨텐츠. null이면 창 안에서 고른다(+ 상자로 열었을 때) */
  initialKey: string | null;
  /** 고치는 중이면 지금 적힌 값, 새로 넣는 중이면 빈 문자열 */
  initialAmount: string;
  /** 이미 있는 노드를 고치는 중인가 — 버튼 글자가 달라진다 */
  editing: boolean;
  /** 고치는 중이면 그 노드(지역·단계·보약·요일을 이어받는다) */
  initialBlock?: ComboBlock;
  /** 지역을 미리 고를 기준 레벨 */
  level: number;
  /** 사냥의 시작 칸에 미리 채울 값 — 계산기에 적어 둔 현재 레벨·경험치 */
  huntFrom: { lv: string; pct: string };
  /** 버닝 BEYOND MAX가 켜져 있는가 — 새로 넣는 사냥이 레벨을 건너뛰어 계산하는지를 정한다 */
  beyond: boolean;
  /** 캐릭터 API로 받은 보약 % */
  epicBonus: number;
  mpBonus: number;
  onApply: (key: string, amount: string, params: Pick<ComboBlock, 'zone' | 'stage' | 'bonus' | 'sunday' | 'hunt' | 'mobLevel' | 'rare' | 'potion'>) => void;
  onClose: () => void;
  /** 몬스터파크 요일 버튼 — 캘린더가 날짜로 정해 준다(일요일 칸은 일요일·썬데이, 다른 날은 하나뿐이라 버튼을 그리지 않는다) */
  mpSundayChoices?: readonly SundayType[];
}

/** 몬스터파크 하루 입장 횟수 버튼 — 1~7회 */
const MP_RUNS = [1, 2, 3, 4, 5, 6, 7] as const;

export default function ComboBlockModal({ initialKey, initialAmount, editing, initialBlock: ib, level, huntFrom, beyond, epicBonus, mpBonus, onApply, onClose, mpSundayChoices }: Props) {
  const [key, setKey] = useState(initialKey);
  // 몬스터파크는 버튼으로 고르므로 새로 넣을 때 7회(하루 최대)를 미리 골라 둔다
  const [value, setValue] = useState(initialAmount || (initialKey === MP_KEY ? '7' : ''));
  const inputRef = useRef<HTMLInputElement>(null);

  // 사냥의 시작은 고정이다(고칠 수 없다) — 새로 넣을 때는 지금 쌓인 노드를 마친 정확한 위치, 고칠 때는 저장해 둔 값.
  // 사람이 적는 값은 늘 반올림된 값이라 실제 위치와 어긋나므로, 시작만큼은 정확한 값을 그대로 쓴다. 도달만 적는다
  const huntFromLv = ib?.hunt?.fromLv ?? huntFrom.lv;
  const huntFromPct = ib?.hunt?.fromPct ?? huntFrom.pct;
  const huntStartOk = !!LEVEL_EXP[parseInt(huntFromLv)]?.required;
  const [huntToLv, setHuntToLv] = useState(ib?.hunt?.toLv ?? '');
  const [huntToPct, setHuntToPct] = useState(ib?.hunt?.toPct ?? '');
  // 버닝 여부는 넣는 순간 정해져 노드에 남는다(고칠 때는 그 노드가 넣어질 때의 값) — 사냥이 올린 경험치는 고정이라 나중에 버튼을 바꿔도 안 변한다
  const huntBeyond = ib?.hunt ? ib.hunt.beyond === true : beyond;
  const huntInput = { fromLv: huntFromLv, fromPct: huntFromPct, toLv: huntToLv, toPct: huntToPct, ...(huntBeyond ? { beyond: true } : {}) };
  const hunt = parseHunt(huntInput);
  // 버닝을 빼면 맞는 구간인데 버닝 때문에 안 맞는다 = 목표가 버닝 BEYOND MAX로 건너뛰는 레벨이다(282에서 283 등)
  const huntSkipped = !hunt && huntBeyond && parseHunt({ ...huntInput, beyond: undefined }) !== null;

  // 에픽 던전·몬스터파크의 선택값. 고치는 중이면 그 노드의 값, 새로 넣으면 현재 레벨에 맞는 지역·0단계·평일
  const [epicZone, setEpicZone] = useState<EpicDungeonZone>(ib?.key === EPIC_KEY && isEpicZone(ib.zone) ? ib.zone : getEpicDungeonZone(level));
  const [mpZone, setMpZone] = useState<string>(ib?.key === MP_KEY && isMpZone(ib.zone) ? ib.zone : getMonsterParkZone(level));
  const [stage, setStage] = useState<number>(ib?.key === EPIC_KEY && ib.stage != null ? ib.stage : 0);
  const sundayChoices = mpSundayChoices ?? SUNDAY_TYPES;
  const [sunday, setSunday] = useState<SundayType>(ib?.key === MP_KEY && ib.sunday && sundayChoices.includes(ib.sunday) ? ib.sunday : sundayChoices[0]);
  // 성장의 비약 — 고치는 중이면 그 노드의 비약, 새로 넣으면 첫 비약
  const [potion, setPotion] = useState<string>(ib?.key === GROWTH_KEY && GROWTH_CHOICES.some(g => g.key === ib.potion) ? ib.potion! : GROWTH_CHOICES[0]?.key ?? '');
  // 보약 칸 — 노드에 적힌 값이 있으면 그것, 없으면(자동) API 값을 채운다. 컨텐츠마다 API 값이 다르다
  const apiOf = (k: string) => (k === EPIC_KEY ? epicBonus : mpBonus);
  const bonusInit = (k: string) => (ib?.key === k && ib.bonus ? ib.bonus : apiOf(k) > 0 ? String(apiOf(k)) : '');
  const [bonusText, setBonusText] = useState(() => (initialKey && isParamKey(initialKey) ? bonusInit(initialKey) : ''));
  // 몬스터 레벨 칸(혹한의 폭실리언 결정·골드리치의 저금통) — 캐릭터 정보로 채우지 않고 비워 둔다. 고치는 중이면 그 노드의 값
  const [mobText, setMobText] = useState(() => (ib && isBoosterKey(ib.key) ? ib.mobLevel ?? '' : ''));
  const mobToSave = () => mobText.trim();
  // 골드리치의 저금통 — 플라잉 골드 머니로 바뀐 저금통으로 셀지
  const [rare, setRare] = useState(ib?.rare === true);
  const pick = (k: string) => {
    if (k !== key && isParamKey(k)) setBonusText(bonusInit(k));
    // 다른 컨텐츠를 고르면 적던 수량은 기억하지 않고 비운다(컨텐츠마다 단위가 달라 끌고 가면 헷갈린다).
    // 몬스터파크만 버튼으로 고르므로 하루 최대인 7을 미리 골라 둔다
    if (k !== key) { setValue(k === MP_KEY ? '7' : ''); setRare(false); }
    setKey(k);
  };
  /** 저장할 보약 — API 값과 같으면 ''(자동: 나중에 API 값이 바뀌면 따라간다), 다르면 적은 값 그대로 */
  const bonusToSave = (k: string) => {
    const t = bonusText.trim();
    const api = apiOf(k);
    if (t === '') return api === 0 ? '' : '0';
    const v = parseFloat(t);
    return !isNaN(v) && v === api ? '' : t;
  };

  // 상위 몹으로 바뀔 확률 — 골드리치의 저금통만 있다(없으면 '소환 몬스터' 줄을 안 그린다)
  const rareChance = key ? boosterRareChance(key) : null;
  // 에픽·몬파는 고른 값으로 표를 즉석에서 만든다(이름·최소 레벨·빠른 수량 버튼이 거기서 나온다)
  const content = key
    ? resolveCombo(
        { key, zone: key === EPIC_KEY ? epicZone : mpZone, stage, sunday, potion: key === GROWTH_KEY ? potion : undefined, bonus: isParamKey(key) ? bonusToSave(key) : undefined, hunt: key === HUNT_KEY ? huntInput : undefined, mobLevel: isBoosterKey(key) ? mobToSave() : undefined, rare },
        { epic: epicBonus, mp: mpBonus },
      )
    : null;

  useEffect(() => {
    lockScroll();
    return unlockScroll;
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // 컨텐츠가 정해지면 바로 숫자를 칠 수 있게. 고치는 중이면 통째로 골라 둬 덮어쓰기 쉽게 한다
  // (content는 렌더마다 새로 만들어져서 key로 본다 — 안 그러면 지역을 누를 때마다 수량칸을 다시 잡는다)
  // 손가락이 주 입력인 기기(터치)는 칸을 잡으면 화면 키보드가 올라와 창을 가리므로 잡지 않는다 — 칸을 직접 누를 때만 열린다
  useEffect(() => {
    if (!key) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;
    inputRef.current?.focus();
    if (initialAmount) inputRef.current?.select();
  }, [key, initialAmount]);

  const num = parseFloat(value);
  // 에픽 던전·사냥은 횟수를 받지 않는다(1회로 친다) — 수량이 비어도 넣을 수 있다. 사냥은 구간이 맞아야 한다
  // 부스터류는 몬스터 레벨이 표(260~309) 안이어야 한다
  const mobOk = !key || !isBoosterKey(key) || !!MONSTER_EXP[parseInt(mobText)];
  const ok = !!content && mobOk && (key === EPIC_KEY || (key === HUNT_KEY ? !!hunt : (!isNaN(num) && num > 0)));
  const apply = () => {
    if (!ok || !key) return;
    const params = key === EPIC_KEY ? { zone: epicZone, stage, bonus: bonusToSave(key) }
      : key === MP_KEY ? { zone: mpZone, sunday, bonus: bonusToSave(key) }
      : key === HUNT_KEY ? { hunt: huntInput }
      : key === GROWTH_KEY ? { potion }
      : isBoosterKey(key) ? { mobLevel: mobToSave(), ...(rare && rareChance != null ? { rare: true } : {}) }
      : {};
    onApply(key, key === EPIC_KEY || key === HUNT_KEY ? '1' : value, params);
  };

  const min = content ? comboMinLevel(content) : MIN_LEVEL;

  // 시간형(사우나/리조트)은 시간과 분을 따로 받는다 — 입력칸의 값(value)은 기존처럼 '시간'을 소수로 적은 글자라
  // 예전에 저장한 노드('1.5')도 그대로 읽힌다. 화면의 시간·분은 그 값에서 매번 풀어 쓴다
  const timeParts = (raw: string) => {
    const n = parseFloat(raw);
    const t = isNaN(n) ? 0 : Math.round(n * 60);
    return { h: t >= 60 ? String(Math.floor(t / 60)) : '', m: t % 60 ? String(t % 60) : '' };
  };
  const setTime = (h: string, m: string) => {
    const total = (parseInt(h) || 0) * 60 + (parseInt(m) || 0);
    setValue(total ? String(+(total / 60).toFixed(6)) : '');
  };

  /** 정수만 받는 작은 입력칸. 모바일은 실제 글자 16px(확대 방지)를 scale로 시각적으로만 줄이고, PC(lg)는 12px 그대로 — SimNumInput과 같은 꼼수.
   *  SimNumInput은 ref를 못 받고 단위를 안에 넣어서, 포커스·전체 선택이 필요한 이 창에서는 같은 클래스로 따로 쓴다 */
  const intBox = (val: string, onCh: (v: string) => void, widthCls: string, opts?: { ref?: typeof inputRef; max?: number; decimal?: boolean; unit?: string }) => (
    <div className={'relative flex items-center shrink-0 h-[24px] ' + widthCls}>
      <input
        ref={opts?.ref}
        type="text"
        inputMode={opts?.decimal ? 'decimal' : 'numeric'}
        value={val}
        onChange={e => {
          let v = opts?.decimal
            ? e.target.value.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1')
            : e.target.value.replace(/[^0-9]/g, '');
          if (opts?.max != null && v !== '' && !opts.decimal) v = String(Math.min(parseInt(v), opts.max));
          onCh(v);
        }}
        onKeyDown={e => { if (e.key === 'Enter') apply(); }}
        placeholder="0"
        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 scale-75 w-[calc(100%/0.75)] h-[calc(100%/0.75)] text-[16px] text-center border-[2.6667px] border-yellow-400 dark:border-yellow-600 rounded-[5.3333px] bg-yellow-50 dark:bg-zinc-800 py-0 px-[8px] text-gray-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-yellow-400 lg:static lg:translate-x-0 lg:translate-y-0 lg:scale-100 lg:w-full lg:h-full lg:text-[12px] lg:border-2 lg:rounded lg:px-1.5 ${opts?.unit ? (opts.unit.length >= 2 ? 'pr-[37.3333px] lg:pr-7' : 'pr-[21.3333px] lg:pr-4') : ''}`}
      />
      {/* 단위는 입력칸 안쪽 오른쪽에 — SimNumInput과 같은 모양 */}
      {opts?.unit && <span className="absolute right-1.5 text-[10px] text-gray-400 dark:text-zinc-500 pointer-events-none">{opts.unit}</span>}
    </div>
  );

  const huntRow = (label: string, lv: string, setLv: (v: string) => void, pct: string, setPct: (v: string) => void) => (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[12px] text-gray-500 dark:text-zinc-400 shrink-0">{label}</span>
      <div className="flex items-center gap-2">
        <SimNumInput value={lv} onChange={setLv} unit="레벨" pad="7" width="w-16" />
        <SimNumInput value={pct} onChange={setPct} decimal unit="%" pad="4" width="w-24" placeholder="0.00" />
      </div>
    </div>
  );

  const onOff = (on: boolean) =>
    on
      ? 'bg-orange-500 border-orange-500 text-white'
      : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400 hover:border-orange-400 dark:hover:border-orange-400';
  const presetBtn = (on: boolean) => 'flex-1 h-7 rounded border-2 text-[12px] font-medium transition-colors cursor-pointer ' + onOff(on);
  // 지역 버튼은 한 줄에 네 개 — 글자를 조금 줄여 '아르테리아'(5자)가 들어가게 한다
  const zoneBtn = (on: boolean) => 'h-7 px-0.5 rounded border-2 text-[11px] font-medium truncate transition-colors cursor-pointer ' + onOff(on);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[70] p-4">
      <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-xl p-5 w-full max-w-[320px] max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-2 mb-3">
          <p className="text-sm font-bold text-gray-800 dark:text-zinc-100 leading-tight">
            {editing ? '컨텐츠 수정' : '컨텐츠 추가'}
          </p>
          <button onClick={onClose} className="shrink-0 text-gray-400 hover:text-gray-600 dark:hover:text-zinc-200 transition-colors cursor-pointer leading-none" aria-label="닫기">×</button>
        </div>

        {/* 컨텐츠 고르기 — 고치는 중에 다른 걸 누르면 그 자리의 컨텐츠가 바뀐다 */}
        <div className="grid grid-cols-4 gap-1 mb-3">
          {COMBO_PICKER.map(c => {
            const on = c.key === key;
            return (
              <button
                key={c.key}
                onClick={() => pick(c.key)}
                className={
                  'relative aspect-square px-0.5 rounded border-2 flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ' +
                  (on
                    ? 'bg-orange-50 dark:bg-orange-900/30 border-orange-500'
                    // 이벤트 컨텐츠는 좌측 메뉴의 이벤트 버튼처럼 노란 테두리
                    : 'bg-white dark:bg-zinc-800 hover:border-orange-400 dark:hover:border-orange-400 ' + (c.eventPeriod ? 'border-yellow-400' : 'border-gray-300 dark:border-zinc-600'))
                }
              >
                {/* 이벤트 휘장 — 좌측 메뉴의 EVENT와 같은 모양, 칸 좌상단 모서리에 걸쳐 붙인다. 기간은 마우스를 올리면 */}
                {c.eventPeriod && (
                  <span
                    title={c.eventPeriod}
                    className="absolute -top-1.5 -left-1.5 px-1.5 py-px rounded-md bg-orange-600 text-white text-[10px] font-bold leading-tight shadow-sm ring-2 ring-white dark:ring-zinc-900"
                  >
                    EVENT
                  </span>
                )}
                <img src={`/icons/${assetSlug(c.icon)}.png`} alt="" className="w-7 h-7 shrink-0 object-contain" />
                {/* 긴 이름은 정해 둔 자리('/')에서 줄을 바꾼다 — 칸이 좁아 저절로 접히면 어디서 끊길지 모른다 */}
                <span className="w-full text-[10px] leading-tight tracking-tight text-center whitespace-pre-line line-clamp-2 text-gray-700 dark:text-zinc-300">{comboLabel(c)}</span>
              </button>
            );
          })}
        </div>

        {/* 컨텐츠 고르는 칸과 그 아래 설정 사이 구분선 */}
        <div className="border-t border-gray-200 dark:border-zinc-700 mb-3" />

        {content ? (
          <>
            {/* 성장의 비약 — 아래에서 어떤 비약인지 고른다 */}
            {key === GROWTH_KEY && (
              <>
                <div className="grid grid-cols-2 gap-1 mb-3">
                  {GROWTH_CHOICES.map(g => (
                    <button key={g.key} onClick={() => setPotion(g.key)} className={zoneBtn(potion === g.key)} title={g.name}>{g.name}</button>
                  ))}
                </div>
                <div className="border-t border-gray-200 dark:border-zinc-700 mb-3" />
              </>
            )}
            {/* 에픽 던전 — 지역 · 단계 · 보약 */}
            {key === EPIC_KEY && (
              <div className="flex flex-col gap-3 mb-3">
                <div className="grid grid-cols-4 gap-1">
                  {EPIC_DUNGEON_ZONES.map(z => (
                    <button key={z.zone} onClick={() => setEpicZone(z.zone)} className={zoneBtn(epicZone === z.zone)}>{epicZoneShortLabel(z.zone)}</button>
                  ))}
                </div>
                <div className="border-t border-gray-200 dark:border-zinc-700" />
                <div className="flex gap-1">
                  {EPIC_STAGES.map(s => (
                    <button key={s} onClick={() => setStage(s)} className={presetBtn(stage === s)}>{s}단계</button>
                  ))}
                </div>
              </div>
            )}
            {/* 몬스터파크 — 지역 · 요일 · 보약 */}
            {key === MP_KEY && (
              <div className="flex flex-col gap-3 mb-3">
                <div className="grid grid-cols-4 gap-1">
                  {MONSTER_PARK_ZONES.map(z => (
                    <button key={z.zone} onClick={() => setMpZone(z.zone)} className={zoneBtn(mpZone === z.zone)}>{z.zone}</button>
                  ))}
                </div>
                {sundayChoices.length > 1 && (
                  <>
                    <div className="border-t border-gray-200 dark:border-zinc-700" />
                    <div className="flex gap-1">
                      {sundayChoices.map(t => (
                        <button key={t} onClick={() => setSunday(t)} className={presetBtn(sunday === t)}>{t}</button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
            {key && isParamKey(key) && (
              <>
              <div className="border-t border-gray-200 dark:border-zinc-700 mb-3" />
              <div className="flex items-center justify-between gap-3 mb-3">
                <span className="text-[12px] text-gray-500 dark:text-zinc-400 shrink-0">보약</span>
                <div className="flex items-center gap-2 min-w-0">
                  <SimNumInput value={bonusText} onChange={setBonusText} unit="%" pad="4" width="w-16" max={key === EPIC_KEY ? 200 : undefined} />
                </div>
              </div>
              {/* 몬스터파크는 아래 입장 횟수와 가르는 선이 필요하고, 에픽 던전은 보약이 맨 아래라 선을 두지 않는다 */}
              {key === MP_KEY && <div className="border-t border-gray-200 dark:border-zinc-700 mb-3" />}
              </>
            )}

            {key && isBoosterKey(key) && (
              <>
                {rareChance != null && (
                  <div className="flex items-center justify-between gap-3 mb-3">
                    <span className="text-[12px] text-gray-500 dark:text-zinc-400 shrink-0">소환 몬스터</span>
                    <RareMobButtons chance={rareChance} rare={rare} onChange={setRare} buttonClass={on => 'h-[24px] px-2 rounded border-2 text-[11px] font-medium transition-colors cursor-pointer ' + onOff(on)} />
                  </div>
                )}
                <div className="flex items-center justify-between gap-3 mb-3">
                  <span className="text-[12px] text-gray-500 dark:text-zinc-400 shrink-0">몬스터 레벨</span>
                  <SimNumInput value={mobText} onChange={setMobText} unit="레벨" pad="7" width="w-16" />
                </div>
              </>
            )}

            {key === HUNT_KEY ? (
              // 사냥은 변수가 많아 계산하지 않고, 사용자가 시작·도달 레벨과 경험치를 적는다
              <div className="flex flex-col gap-2 mb-2">
                {/* 시작 — 고정(글자로만 보여 준다) */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] text-gray-500 dark:text-zinc-400 shrink-0">시작</span>
                  <span className="h-[24px] px-2 flex items-center rounded border-2 border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-[12px] text-gray-600 dark:text-zinc-300">
                    {huntStartOk ? `Lv.${huntFromLv}  ${(parseFloat(huntFromPct) || 0).toFixed(3)}%` : '-'}
                  </span>
                </div>
                {huntRow('목표', huntToLv, setHuntToLv, huntToPct, setHuntToPct)}
                {hunt
                  ? <p className="text-[11px] text-gray-500 dark:text-zinc-400 text-right">경험치 <span className="font-bold text-gray-800 dark:text-zinc-100">{fmtNum(hunt.exp)}</span></p>
                  : !huntStartOk
                    ? <p className="text-[10px] text-red-400 dark:text-red-500 text-right">계산기의 시작 레벨·경험치를 먼저 확인해주세요.</p>
                    : parseInt(huntFromLv) >= MAX_LEVEL
                    ? <p className="text-[10px] text-red-400 dark:text-red-500 text-right">만렙이라 사냥을 넣을 수 없어요.</p>
                    : huntToLv !== ''
                      ? <p className="text-[10px] text-red-400 dark:text-red-500 text-right">{huntSkipped ? '버닝 BEYOND MAX로 건너뛰는 레벨이에요.' : '입력을 확인해주세요.'}</p>
                      : <p className="text-[10px] text-gray-400 dark:text-zinc-500 text-right">시작은 현재 최종 레벨·경험치 고정이에요. 목표 레벨을 적어주세요</p>}
              </div>
            ) : key === EPIC_KEY ? (
              // 에픽 던전은 횟수 없이 1회로 친다 — 고른 지역·단계는 위 버튼에 이미 보여서 아래에 따로 적지 않는다
              null
            ) : key === MP_KEY ? (
              // 몬스터파크는 하루 입장 횟수(1~7)를 버튼으로
              <>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="shrink-0 text-[12px] text-gray-500 dark:text-zinc-400">입장 횟수</span>
                </div>
                <div className="flex gap-1 mb-2">
                  {MP_RUNS.map(n => (
                    <button key={n} onClick={() => setValue(String(n))} className={presetBtn(value === String(n))}>{n}</button>
                  ))}
                </div>
              </>
            ) : (
            content.decimal ? (
              // 시간형 — 이름과 같은 행에 시간·분 입력칸(같은 폭)을 오른쪽으로
              <div className="flex items-center gap-1.5 mb-1.5">
                <p className="flex-1 min-w-0 text-[12px] text-gray-600 dark:text-zinc-300 truncate">{content.name}</p>
                {intBox(timeParts(value).h, v => setTime(v, timeParts(value).m), 'w-[56px]', { ref: inputRef, unit: '시간' })}
                {intBox(timeParts(value).m, v => setTime(timeParts(value).h, v), 'w-[56px]', { max: 59, unit: '분' })}
              </div>
            ) : (
            /* 이름과 입력칸을 한 행에 — 입력칸을 폭 가득 늘리면 숫자 두세 자에 견줘 너무 크다 */
            <div className="flex items-center gap-2 mb-1.5">
              <p className="flex-1 min-w-0 text-[12px] text-gray-600 dark:text-zinc-300 truncate">{key && isBoosterKey(key) ? '개수' : content.name}</p>
              {intBox(value, setValue, 'w-[64px]', { ref: inputRef, unit: content.inputUnit })}
            </div>
            )
            )}

            {min > MIN_LEVEL && (
              <p className="text-[10px] text-gray-400 dark:text-zinc-500 mb-2">Lv.{min}부터 이용 가능해요.</p>
            )}
            {/* 아래 취소·넣기 버튼과 띄우는 여백 */}
            <div className="h-2" />
          </>
        ) : (
          <p className="text-[11px] text-gray-400 dark:text-zinc-500 mb-4">컨텐츠를 선택해주세요.</p>
        )}

        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 h-9 rounded-lg border-2 border-gray-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 text-gray-600 dark:text-zinc-400 text-sm font-bold hover:border-gray-400 dark:hover:border-zinc-500 transition-colors cursor-pointer"
          >취소</button>
          <button
            onClick={apply}
            disabled={!ok}
            className="flex-1 h-9 rounded-lg bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >{editing ? '수정' : '넣기'}</button>
        </div>
      </div>
    </div>
  );
}
