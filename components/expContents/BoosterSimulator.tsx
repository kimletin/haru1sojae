'use client';
import { useEffect, useState } from 'react';
import CardHeader from '@/components/ui/CardHeader';
import Num from '@/components/ui/Num';
import SimNumInput from '@/components/expContents/SimNumInput';
import { LEVEL_EXP, MIN_LEVEL, MAX_LEVEL } from '@/data/levelExp';
import { BEYOND_MAX_LEVEL } from '@/data/levelRange';
import { MONSTER_EXP } from '@/data/monsterExp';
import { boosterExpPerUse, type BoosterItem } from '@/data/boosterItems';
import { calcFlatByCount, calcFlatByTarget, findStartForTarget, type RevStartResult } from '@/components/expContents/simMath';

// 부스터류 이벤트 아이템(혹한의 폭실리언 결정 · 골드리치의 저금통) 시뮬레이터.
//
// 교환권·농장 시뮬레이터와 다른 점은 하나뿐이다 — 1개당 경험치가 캐릭터 레벨이 아니라
// '잡고 있는 몹'으로 정해진다. 그래서 몬스터 레벨 입력칸이 따로 있고, 레벨이 올라가는 동안
// 1개당 경험치는 변하지 않는다(data/boosterItems.ts · simMath의 calcFlat* 참고).

interface Props {
  /** 어느 아이템인지 — 배수·단위·이름이 여기서 온다 */
  item: BoosterItem;
  charLevel: number;
  /** 캐릭터 정보에서 고른 사냥터 몹 레벨 — 입력칸 초기값 */
  monsterLevel: number;
  hasCharacter: boolean;
  todayExpRate?: number | null;
  slotKey?: number;
}

type SimResult =
  | { type: '개수'; gainedExp: number; gainPct: number; finalLevel: number; finalPct: number }
  | { type: '목표'; gainedExp: number; gainPct: number; finalLevel: number; finalPct: number; count: number };

/** 몹 경험치 표가 있는 레벨만 계산할 수 있다 (Lv.260~309) */
function mobExpOf(level: number): number {
  return MONSTER_EXP[level] ?? 0;
}

export default function BoosterSimulator({ item, charLevel, monsterLevel, hasCharacter, todayExpRate, slotKey }: Props) {
  // 시뮬레이터 state
  const [simLevel, setSimLevel] = useState(hasCharacter ? String(charLevel) : '');
  const [simExpPct, setSimExpPct] = useState('');
  const [simMonLevel, setSimMonLevel] = useState(String(monsterLevel));
  const [simBeyond, setSimBeyond] = useState(false);
  const [simMode, setSimMode] = useState<'개수' | '목표'>('개수');
  const [simCount, setSimCount] = useState('');
  const [simTarget, setSimTarget] = useState('');
  const [simResult, setSimResult] = useState<SimResult | null>(null);

  // 역산 시뮬레이터 state
  const [revTarget, setRevTarget] = useState('');
  const [revCount, setRevCount] = useState('');
  const [revMonLevel, setRevMonLevel] = useState(String(monsterLevel));
  const [revBeyond, setRevBeyond] = useState(false);
  const [revResult, setRevResult] = useState<RevStartResult | null>(null);

  // 오늘 경험치 자동 입력
  useEffect(() => {
    if (todayExpRate != null) setSimExpPct(todayExpRate.toFixed(3));
  }, [todayExpRate]);

  // 슬롯/레벨/사냥터 변경 시 리셋
  useEffect(() => {
    setSimLevel(hasCharacter ? String(charLevel) : '');
    setSimMonLevel(String(monsterLevel));
    setRevMonLevel(String(monsterLevel));
    setSimResult(null);
    setRevResult(null);
  // slotKey가 바뀌면 charLevel이 같아도 강제 갱신
  }, [slotKey, charLevel, monsterLevel, hasCharacter]);

  const handleSimCalc = () => {
    const lv = parseInt(simLevel) || 0;
    const expPct = Math.min(100, Math.max(0, parseFloat(simExpPct) || 0));
    const perItemExp = boosterExpPerUse(item, mobExpOf(parseInt(simMonLevel)));
    if (!LEVEL_EXP[lv] || perItemExp <= 0) return;
    if (simMode === '개수') {
      const count = parseInt(simCount);
      if (!count || count <= 0) return;
      const res = calcFlatByCount(lv, expPct, count, perItemExp, simBeyond);
      if (!res) return;
      setSimResult({ type: '개수', ...res });
    } else {
      const targetLv = parseInt(simTarget);
      if (!targetLv || targetLv <= lv || (targetLv < MAX_LEVEL && !LEVEL_EXP[targetLv])) return;
      const res = calcFlatByTarget(lv, expPct, targetLv, perItemExp, simBeyond);
      if (!res) return;
      setSimResult({ type: '목표', ...res });
    }
  };

  const handleRevCalc = () => {
    const targetLv = parseInt(revTarget);
    const count = parseInt(revCount);
    const perItemExp = boosterExpPerUse(item, mobExpOf(parseInt(revMonLevel)));
    if (!targetLv || targetLv < MIN_LEVEL + 1 || targetLv > MAX_LEVEL) return;
    if (!count || count < 1 || count > 99999 || perItemExp <= 0) return;
    const res = findStartForTarget(targetLv, (sl, sp) => calcFlatByCount(sl, sp, count, perItemExp, revBeyond) ?? { finalLevel: sl, finalPct: sp });
    if (!res) { setRevResult({ ok: false, msg: '재화가 너무 많아요 (260레벨 이전 필요)' }); return; }
    setRevResult({ ok: true, startLevel: res.startLevel, startPct: res.startPct, targetLevel: targetLv });
  };

  // 지금 입력된 몬스터 레벨에서 1개당 경험치 — 두 카드가 같이 쓴다
  const simPerItem = boosterExpPerUse(item, mobExpOf(parseInt(simMonLevel)));

  const modeBtn = (active: boolean) =>
    'px-2 py-0 h-[24px] text-[12px] font-medium rounded border-2 transition-colors cursor-pointer ' +
    (active
      ? 'bg-orange-500 border-orange-500 text-white'
      : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400 hover:border-orange-400 dark:hover:border-orange-400');

  return (
    <>
      <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col">
        <CardHeader title="시뮬레이터" className="shrink-0" />
        <div className="p-4 flex flex-col gap-3">
          <p className="text-[10px] text-gray-400 dark:text-zinc-500 leading-relaxed">
            현재 레벨·경험치와 개수(또는 목표 레벨)를 입력하면 도달 레벨을 계산합니다.
            1개당 경험치는 잡는 몹으로 정해져서, 레벨이 올라도 변하지 않아요.
          </p>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">현재 레벨</span>
              <SimNumInput value={simLevel} onChange={setSimLevel} unit="레벨" pad="7" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">현재 경험치</span>
              <SimNumInput value={simExpPct} onChange={setSimExpPct} decimal unit="%" pad="4" placeholder="0.000" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">몬스터 레벨</span>
              <SimNumInput value={simMonLevel} onChange={setSimMonLevel} unit="레벨" pad="7" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">버닝</span>
              <button
                onClick={() => setSimBeyond(v => !v)}
                disabled={parseInt(simLevel) > BEYOND_MAX_LEVEL}
                className={'px-2 py-0 h-[24px] text-[12px] font-medium rounded border-2 transition-colors ' +
                  (parseInt(simLevel) > BEYOND_MAX_LEVEL
                    ? 'opacity-40 cursor-not-allowed bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400'
                    : 'cursor-pointer ' + (simBeyond
                      ? 'bg-orange-500 border-orange-500 text-white'
                      : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400 hover:border-orange-400 dark:hover:border-orange-400'))}
              >
                버닝 BEYOND MAX
              </button>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">종류</span>
              <div className="flex gap-1">
                {(['개수', '목표'] as const).map(m => (
                  <button key={m} onClick={() => { setSimMode(m); setSimResult(null); }} className={modeBtn(simMode === m)}>
                    {m}
                  </button>
                ))}
              </div>
            </div>
            {simMode === '개수' && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">개수</span>
                <SimNumInput value={simCount} onChange={setSimCount} unit="개" pad="5" />
              </div>
            )}
            {simMode === '목표' && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">목표 레벨</span>
                <SimNumInput value={simTarget} onChange={setSimTarget} unit="레벨" pad="7" />
              </div>
            )}
          </div>
          {(() => {
            const lv = parseInt(simLevel);
            const expPct = parseFloat(simExpPct);
            const monLv = parseInt(simMonLevel);
            const count = parseInt(simCount);
            const target = parseInt(simTarget);
            let reason: string | null = null;
            if (simLevel === '' || isNaN(lv)) reason = '레벨을 입력해주세요';
            else if (lv < MIN_LEVEL || lv > MAX_LEVEL - 1) reason = '레벨이 올바르지 않아요';
            // 수치 미확보 레벨 — 이걸 안 막으면 버튼이 눌리는데 계산이 조용히 빠져나간다
            else if (!LEVEL_EXP[lv]) reason = '아직 수치가 없는 레벨이에요';
            else if (simExpPct !== '' && (isNaN(expPct) || expPct < 0 || expPct > 100)) reason = '경험치%가 올바르지 않아요';
            else if (simMonLevel === '' || isNaN(monLv)) reason = '몬스터 레벨을 입력해주세요';
            // 몹 경험치 표는 Lv.309까지만 있다 — 그 위 몹은 게임에 없다
            else if (!MONSTER_EXP[monLv]) reason = '그 레벨의 몬스터가 없어요';
            else if (simMode === '개수') {
              if (simCount === '' || isNaN(count)) reason = '개수를 입력해주세요';
              else if (count < 1 || count > 99999) reason = '개수가 올바르지 않아요';
            } else {
              if (simTarget === '' || isNaN(target)) reason = '목표 레벨을 입력해주세요';
              else if (target <= lv || target > MAX_LEVEL) reason = '목표 레벨이 올바르지 않아요';
              else if (!LEVEL_EXP[target - 1]) reason = '아직 수치가 없는 레벨이에요';
            }
            return (
              <button onClick={handleSimCalc} disabled={!!reason} className="w-full py-2 rounded-lg bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
                {reason ?? '계산하기'}
              </button>
            );
          })()}
          <div className="mt-1 flex flex-col gap-2.5 border-t border-gray-100 dark:border-zinc-700 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-zinc-400">1개당 경험치</span>
              <div className="text-right">
                {simPerItem > 0
                  ? <span className="font-bold text-gray-800 dark:text-zinc-100"><Num n={simPerItem} /></span>
                  : <span className="font-bold text-gray-300 dark:text-zinc-600">-</span>}
              </div>
            </div>
            {simMode === '목표' && (
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-500 dark:text-zinc-400">사용 개수</span>
                {simResult && simResult.type === '목표'
                  ? <span className="font-bold text-gray-800 dark:text-zinc-100">{simResult.count.toLocaleString()}개</span>
                  : <span className="font-bold text-gray-300 dark:text-zinc-600">-</span>}
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-zinc-400">획득 경험치</span>
              <div className="text-right">
                {simResult
                  ? <><span className="font-bold text-orange-600 dark:text-orange-400"><Num n={simResult.gainedExp} /></span><span className="ml-1.5 text-sm text-orange-400 dark:text-orange-500">(+{simResult.gainPct.toFixed(3)}%)</span></>
                  : <span className="font-bold text-gray-300 dark:text-zinc-600">-</span>}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-zinc-400">달성 레벨</span>
              <div className="text-right">
                {simResult
                  ? <><span className="font-bold text-gray-800 dark:text-zinc-100">Lv.{simResult.finalLevel}</span><span className="ml-1.5 text-sm text-orange-400 dark:text-orange-500">{simResult.finalPct.toFixed(3)}%</span></>
                  : <span className="font-bold text-gray-300 dark:text-zinc-600">-</span>}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col">
        <CardHeader title="목표 레벨 역산" className="shrink-0" />
        <div className="p-4 flex flex-col gap-3 flex-1">
          <p className="text-[10px] text-gray-400 dark:text-zinc-500 leading-relaxed">목표 레벨과 개수를 입력하면, 어느 시점부터 사용하면 되는지 알려줍니다.</p>
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">목표 레벨</span>
              <SimNumInput value={revTarget} onChange={setRevTarget} unit="레벨" pad="7" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">개수</span>
              <SimNumInput value={revCount} onChange={setRevCount} unit="개" pad="5" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">몬스터 레벨</span>
              <SimNumInput value={revMonLevel} onChange={setRevMonLevel} unit="레벨" pad="7" />
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">버닝</span>
              <button
                onClick={() => setRevBeyond(v => !v)}
                className={'px-2 py-0 h-[24px] text-[12px] font-medium rounded border-2 transition-colors cursor-pointer ' +
                  (revBeyond ? 'bg-orange-500 border-orange-500 text-white' : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400 hover:border-orange-400')}>
                버닝 BEYOND MAX
              </button>
            </div>
          </div>
          {(() => {
            const targetLv = parseInt(revTarget);
            const count = parseInt(revCount);
            const monLv = parseInt(revMonLevel);
            let reason: string | null = null;
            if (revTarget === '' || isNaN(targetLv)) reason = '목표 레벨을 입력해주세요';
            else if (targetLv < MIN_LEVEL + 1 || targetLv > MAX_LEVEL) reason = '목표 레벨이 올바르지 않아요';
            else if (!LEVEL_EXP[targetLv - 1]) reason = '아직 수치가 없는 레벨이에요';
            else if (revCount === '' || isNaN(count)) reason = '개수를 입력해주세요';
            else if (count < 1 || count > 99999) reason = '개수가 올바르지 않아요';
            else if (revMonLevel === '' || isNaN(monLv)) reason = '몬스터 레벨을 입력해주세요';
            else if (!MONSTER_EXP[monLv]) reason = '그 레벨의 몬스터가 없어요';
            return (
              <button onClick={handleRevCalc} disabled={!!reason} className="mt-auto w-full py-2 rounded-lg bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
                {reason ?? '계산하기'}
              </button>
            );
          })()}
          <div className="mt-1 flex flex-col gap-2.5 border-t border-gray-100 dark:border-zinc-700 pt-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-zinc-400">사용 시작</span>
              <div className="text-right">
                {revResult?.ok
                  ? <><span className="font-bold text-gray-800 dark:text-zinc-100">Lv.{revResult.startLevel}</span><span className="ml-1.5 text-sm text-orange-400 dark:text-orange-500">({revResult.startPct.toFixed(3)}%)</span></>
                  : <span className="font-bold text-gray-300 dark:text-zinc-600">-</span>}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-zinc-400">도달 레벨</span>
              <div className="text-right">
                {revResult?.ok
                  ? <><span className="font-bold text-gray-800 dark:text-zinc-100">Lv.{revResult.targetLevel}</span><span className="ml-1.5 text-sm text-orange-400 dark:text-orange-500">(0.000%)</span></>
                  : <span className="font-bold text-gray-300 dark:text-zinc-600">-</span>}
              </div>
            </div>
            {revResult && !revResult.ok && (
              <p className="text-xs text-red-500 text-center">{revResult.msg}</p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
