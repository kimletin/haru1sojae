'use client';
import { useEffect, useState } from 'react';
import CardHeader from '@/components/ui/CardHeader';
import Num from '@/components/ui/Num';
import SimNumInput from '@/components/expContents/SimNumInput';
import TooltipWrapper from '@/components/ui/TooltipWrapper';
import { LEVEL_EXP, MIN_LEVEL, MAX_LEVEL } from '@/data/levelExp';
import { BEYOND_MAX_LEVEL } from '@/data/levelRange';
import { MONSTER_PARK_EXP, getMonsterParkZone } from '@/data/monsterPark';
import { calcLevelUp } from '@/components/expContents/simMath';
import type { SundayType } from '@/types';

const SUNDAY_MULT: Record<SundayType, number> = { '평일·토': 1, '일요일': 1.5, '썬데이': 4 };

interface Props {
  charLevel: number;
  hasCharacter: boolean;
  todayExpRate?: number | null;
  slotKey?: number;
  monsterParkBonus: number;
}

export default function MonsterParkSimulator({ charLevel, hasCharacter, todayExpRate, slotKey, monsterParkBonus }: Props) {
  const [simLevel, setSimLevel] = useState(hasCharacter ? String(charLevel) : "");
  const [simExpPct, setSimExpPct] = useState('');
  const [simPotionBuff, setSimPotionBuff] = useState('');
  const [simBeyond, setSimBeyond] = useState(false);
  const [simRounds, setSimRounds] = useState(7);
  const [simSunday, setSimSunday] = useState<SundayType>('평일·토');
  const [simResult, setSimResult] = useState<{ gainedExp: number; gainPct: number; finalLevel: number; finalPct: number } | null>(null);

  // 오늘 경험치 자동 입력
  useEffect(() => {
    if (todayExpRate != null) setSimExpPct(todayExpRate.toFixed(3));
  }, [todayExpRate]);

  // 보약 자동 입력
  useEffect(() => {
    if (monsterParkBonus > 0) setSimPotionBuff(String(monsterParkBonus));
  }, [monsterParkBonus, slotKey]);

  // 슬롯/레벨 변경 시 리셋
  useEffect(() => {
    setSimLevel(hasCharacter ? String(charLevel) : '');
    setSimResult(null);
  // slotKey가 바뀌면 charLevel이 같아도 강제 갱신
  }, [slotKey, charLevel, hasCharacter]);

  const handleSimCalc = () => {
    const lv = parseInt(simLevel) || 0;
    const expPct = Math.min(100, Math.max(0, parseFloat(simExpPct) || 0));
    const potionBuff = parseFloat(simPotionBuff) || 0;
    if (!LEVEL_EXP[lv]) return;
    const baseExp = MONSTER_PARK_EXP[getMonsterParkZone(lv)];
    if (!baseExp) return;
    const simSundayPct = (SUNDAY_MULT[simSunday] - 1) * 100;
    const totalBonusPct = potionBuff + simSundayPct;
    const expPerRound = Math.round(baseExp * (1 + totalBonusPct / 100));
    const totalGained = expPerRound * simRounds;
    const res = calcLevelUp(lv, expPct, totalGained, simBeyond);
    if (!res) return;
    const gainPct = (res.finalLevel - lv) * 100 + res.finalPct - expPct;
    setSimResult({ gainedExp: totalGained, gainPct, finalLevel: res.finalLevel, finalPct: res.finalPct });
  };

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col">
      <CardHeader title="시뮬레이터" className="shrink-0" />
      <div className="p-4 flex flex-col gap-3">
        <p className="text-[10px] text-gray-400 dark:text-zinc-500 leading-relaxed">현재 레벨·경험치와 입장 횟수를 입력하면 도달 레벨을 계산합니다.</p>
        {/* 정보 행 */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">현재 레벨</span>
            <SimNumInput value={simLevel} onChange={setSimLevel} unit="레벨" pad="7" />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500 dark:text-zinc-400">지역</span>
            {(() => {
              const lv = parseInt(simLevel);
              if (lv >= MAX_LEVEL) return <span className="text-xs text-red-400 dark:text-red-500">{MAX_LEVEL}레벨 미만 입력해주세요</span>;
              if (lv >= MIN_LEVEL) return <span className="text-sm text-orange-500 dark:text-orange-400 font-bold">{getMonsterParkZone(lv)}</span>;
              return <span className="text-xs text-red-400 dark:text-red-500">{MIN_LEVEL}레벨 이상 입력해주세요</span>;
            })()}
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">현재 경험치</span>
            <SimNumInput value={simExpPct} onChange={setSimExpPct} decimal unit="%" pad="4" placeholder="0.000" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">보약</span>
            <SimNumInput value={simPotionBuff} onChange={setSimPotionBuff} unit="%" pad="4" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">버닝</span>
            <button
              onClick={() => setSimBeyond(v => !v)}
              disabled={parseInt(simLevel) >= BEYOND_MAX_LEVEL}
              className={'px-2 py-0 h-[24px] text-[12px] font-medium rounded border-2 transition-colors ' +
                (parseInt(simLevel) >= BEYOND_MAX_LEVEL
                  ? 'opacity-40 cursor-not-allowed bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400'
                  : 'cursor-pointer ' + (simBeyond
                    ? 'bg-orange-500 border-orange-500 text-white'
                    : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400 hover:border-orange-400 dark:hover:border-orange-400'))}
            >
              버닝 BEYOND MAX
            </button>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">요일</span>
            <div className="flex gap-1">
              {([
                { val: '평일·토', tip: '+0%' },
                { val: '일요일',  tip: '+50%' },
                { val: '썬데이',  tip: '+300%' },
              ] as const).map(({ val, tip }) => (
                <TooltipWrapper key={val} tip={tip}>
                  <button
                    onClick={() => setSimSunday(val)}
                    className={
                      'px-2 py-0 h-[24px] text-[12px] font-medium rounded border-2 transition-colors cursor-pointer ' +
                      (simSunday === val
                        ? 'bg-orange-500 border-orange-500 text-white'
                        : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400 hover:border-orange-400 dark:hover:border-orange-400')
                    }
                  >
                    {val}
                  </button>
                </TooltipWrapper>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-gray-500 dark:text-zinc-400">판수</span>
          <div className="flex gap-1.5">
            {[1,2,3,4,5,6,7].map(r => (
              <button key={r} onClick={() => setSimRounds(r)}
                className={'flex-1 py-1.5 rounded-lg text-sm font-bold transition-colors cursor-pointer ' + (simRounds === r ? 'bg-orange-500 text-white' : 'bg-gray-100 dark:bg-zinc-700 text-gray-600 dark:text-zinc-300 hover:bg-orange-100 dark:hover:bg-orange-900/30')}>
                {r}
              </button>
            ))}
          </div>
        </div>
        {(() => {
          const lv = parseInt(simLevel);
          const expPct = parseFloat(simExpPct);
          const buff = parseFloat(simPotionBuff);
          let reason: string | null = null;
          if (simLevel === '' || isNaN(lv)) reason = '레벨을 입력해주세요';
          else if (lv < MIN_LEVEL || lv > MAX_LEVEL - 1) reason = '레벨이 올바르지 않아요';
          // 수치 미확보 레벨 — 이걸 안 막으면 버튼이 눌리는데 계산이 조용히 빠져나간다.
          // REQUIRED는 260부터 차례로 채우므로 맨 위 레벨만 보면 그 아래는 다 있다.
          else if (!LEVEL_EXP[lv]) reason = '아직 수치가 없는 레벨이에요';
          else if (simExpPct !== '' && (isNaN(expPct) || expPct < 0 || expPct > 100)) reason = '경험치%가 올바르지 않아요';
          else if (simPotionBuff !== '' && (isNaN(buff) || buff < 0 || buff > 100)) reason = '보약%가 올바르지 않아요';
          return (
            <button onClick={handleSimCalc} disabled={!!reason} className="w-full py-2 rounded-lg bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
              {reason ?? '계산하기'}
            </button>
          );
        })()}
        <div className="mt-1 flex flex-col gap-2.5 border-t border-gray-100 dark:border-zinc-700 pt-3">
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
  );
}
