'use client';
import { useEffect, useState } from 'react';
import CardHeader from '@/components/ui/CardHeader';
import Num from '@/components/ui/Num';
import SimNumInput from '@/components/expContents/SimNumInput';
import { LEVEL_EXP, MIN_LEVEL, MAX_LEVEL } from '@/data/levelExp';
import { BEYOND_MAX_LEVEL } from '@/data/levelRange';
import { DIVE_MAP_EXP } from '@/data/vipSauna';
import { calcVipSaunaByTime, calcVipSaunaByTarget } from '@/components/expContents/simMath';

interface Props {
  charLevel: number;
  hasCharacter: boolean;
  todayExpRate?: number | null;
  slotKey?: number;
  /** 잠수맵 1시간 경험치 표 — 사우나·리조트가 합쳐져 지금은 하나뿐이다 */
  expTable?: Record<number, number>;
}

type VipSimResult =
  | { type: '시간'; gainedExp: number; gainPct: number; finalLevel: number; finalPct: number }
  | { type: '목표'; gainedExp: number; gainPct: number; finalLevel: number; finalPct: number; hours: number; minutes: number; seconds: number };

export default function VipSaunaSimulator({ charLevel, hasCharacter, todayExpRate, slotKey, expTable = DIVE_MAP_EXP }: Props) {
  // 시뮬레이터 state
  const [vipSimLevel, setVipSimLevel] = useState(hasCharacter ? String(charLevel) : "");
  const [vipSimExpPct, setVipSimExpPct] = useState('');
  const [vipSimBeyond, setVipSimBeyond] = useState(false);
  const [vipSimMode, setVipSimMode] = useState<'목표' | '시간'>('시간');
  const [vipSimTarget, setVipSimTarget] = useState('');
  const [vipSimHours, setVipSimHours] = useState('');
  const [vipSimMinutes, setVipSimMinutes] = useState('');
  const [vipSimResult, setVipSimResult] = useState<VipSimResult | null>(null);


  // 오늘 경험치 자동 입력
  useEffect(() => {
    if (todayExpRate != null) setVipSimExpPct(todayExpRate.toFixed(3));
  }, [todayExpRate]);

  // 슬롯/레벨 변경 시 리셋
  useEffect(() => {
    setVipSimLevel(hasCharacter ? String(charLevel) : '');
    setVipSimResult(null);
  // slotKey가 바뀌면 charLevel이 같아도 강제 갱신
  }, [slotKey, charLevel, hasCharacter]);

  const handleVipSimCalc = () => {
    const lv = parseInt(vipSimLevel) || 0;
    const expPct = Math.min(100, Math.max(0, parseFloat(vipSimExpPct) || 0));
    if (!LEVEL_EXP[lv]) return;
    if (vipSimMode === '시간') {
      const hours = parseInt(vipSimHours) || 0;
      const minutes = parseInt(vipSimMinutes) || 0;
      const totalSeconds = hours * 3600 + minutes * 60;
      if (totalSeconds <= 0) return;
      const res = calcVipSaunaByTime(lv, expPct, totalSeconds, vipSimBeyond, expTable);
      const gainPct = (res.finalLevel - lv) * 100 + res.finalPct - expPct;
      setVipSimResult({ type: '시간', gainedExp: res.gainedExp, gainPct, finalLevel: res.finalLevel, finalPct: res.finalPct });
    } else {
      const targetLv = parseInt(vipSimTarget);
      if (!targetLv || targetLv <= lv || (targetLv < MAX_LEVEL && !LEVEL_EXP[targetLv])) return;
      const res = calcVipSaunaByTarget(lv, expPct, targetLv, vipSimBeyond, expTable);
      if (!res) return;
      setVipSimResult({ type: '목표', gainedExp: res.gainedExp, gainPct: res.gainPct, finalLevel: res.finalLevel, finalPct: res.finalPct, hours: res.hours, minutes: res.minutes, seconds: res.seconds });
    }
  };


  return (
    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col">
      <CardHeader title="시뮬레이터" className="shrink-0" />
      <div className="p-4 flex flex-col gap-3">
        <p className="text-[10px] text-gray-400 dark:text-zinc-500 leading-relaxed">현재 레벨·경험치와 잠수 시간(또는 목표 레벨)을 입력하면 도달 레벨을 계산합니다.</p>
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">현재 레벨</span>
            <SimNumInput value={vipSimLevel} onChange={setVipSimLevel} unit="레벨" pad="7" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">현재 경험치</span>
            <SimNumInput value={vipSimExpPct} onChange={setVipSimExpPct} decimal unit="%" pad="4" placeholder="0.000" />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">버닝</span>
            <button
              onClick={() => setVipSimBeyond(v => !v)}
              disabled={parseInt(vipSimLevel) >= BEYOND_MAX_LEVEL}
              className={'px-2 py-0 h-[24px] text-[12px] font-medium rounded border-2 transition-colors ' +
                (parseInt(vipSimLevel) >= BEYOND_MAX_LEVEL
                  ? 'opacity-40 cursor-not-allowed bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400'
                  : 'cursor-pointer ' + (vipSimBeyond
                    ? 'bg-orange-500 border-orange-500 text-white'
                    : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400 hover:border-orange-400 dark:hover:border-orange-400'))}
            >
              버닝 BEYOND MAX
            </button>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">종류</span>
            <div className="flex gap-1">
              {(['시간', '목표'] as const).map(m => (
                <button key={m} onClick={() => { setVipSimMode(m); setVipSimResult(null); }}
                  className={'px-2 py-0 h-[24px] text-[12px] font-medium rounded border-2 transition-colors cursor-pointer ' +
                    (vipSimMode === m
                      ? 'bg-orange-500 border-orange-500 text-white'
                      : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400 hover:border-orange-400 dark:hover:border-orange-400')}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>
          {vipSimMode === '목표' && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">목표 레벨</span>
              <SimNumInput value={vipSimTarget} onChange={setVipSimTarget} unit="레벨" pad="7" />
            </div>
          )}
          {vipSimMode === '시간' && (
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-gray-500 dark:text-zinc-400 shrink-0">잠수 시간</span>
              <div className="flex items-center gap-1">
                <SimNumInput value={vipSimHours} onChange={setVipSimHours} unit="시간" pad="7" width="w-[60px]" />
                <SimNumInput value={vipSimMinutes} onChange={setVipSimMinutes} unit="분" pad="5" width="w-[44px]" />
              </div>
            </div>
          )}
        </div>
        {(() => {
          const lv = parseInt(vipSimLevel);
          const expPct = parseFloat(vipSimExpPct);
          const target = parseInt(vipSimTarget);
          const hours = parseInt(vipSimHours);
          const minutes = parseInt(vipSimMinutes);
          let reason: string | null = null;
          if (vipSimLevel === '' || isNaN(lv)) reason = '레벨을 입력해주세요';
          else if (lv < MIN_LEVEL || lv > MAX_LEVEL - 1) reason = '레벨이 올바르지 않아요';
          // 수치 미확보 레벨 — 이걸 안 막으면 버튼이 눌리는데 계산이 조용히 빠져나간다.
          // REQUIRED는 260부터 차례로 채우므로 맨 위 레벨만 보면 그 아래는 다 있다.
          else if (!LEVEL_EXP[lv]) reason = '아직 수치가 없는 레벨이에요';
          else if (vipSimExpPct !== '' && (isNaN(expPct) || expPct < 0 || expPct > 100)) reason = '경험치%가 올바르지 않아요';
          else if (vipSimMode === '목표') {
            if (vipSimTarget === '' || isNaN(target)) reason = '목표 레벨을 입력해주세요';
            else if (target <= lv || target > MAX_LEVEL) reason = '목표 레벨이 올바르지 않아요';
            else if (!LEVEL_EXP[target - 1]) reason = '아직 수치가 없는 레벨이에요';
          } else if (vipSimMode === '시간') {
            if ((vipSimHours !== '' && (isNaN(hours) || hours < 0 || hours > 999)) || (vipSimMinutes !== '' && (isNaN(minutes) || minutes < 0 || minutes > 59))) reason = '시간이 올바르지 않아요';
            else if ((hours || 0) === 0 && (minutes || 0) === 0) reason = '시간을 입력해주세요';
          }
          return (
            <button onClick={handleVipSimCalc} disabled={!!reason} className="w-full py-2 rounded-lg bg-orange-500 hover:bg-orange-600 active:bg-orange-700 text-white text-sm font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed">
              {reason ?? '계산하기'}
            </button>
          );
        })()}
        <div className="mt-1 flex flex-col gap-2.5 border-t border-gray-100 dark:border-zinc-700 pt-3">
          {vipSimMode === '목표' && (
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-500 dark:text-zinc-400">소요 시간</span>
              {vipSimResult && vipSimResult.type === '목표'
                ? <span className="font-bold text-gray-800 dark:text-zinc-100">{vipSimResult.hours > 0 ? `${vipSimResult.hours}시간 ` : ''}{vipSimResult.minutes > 0 ? `${vipSimResult.minutes}분 ` : ''}{vipSimResult.seconds > 0 ? `${vipSimResult.seconds}초` : (vipSimResult.hours === 0 && vipSimResult.minutes === 0 ? '0초' : '')}</span>
                : <span className="font-bold text-gray-300 dark:text-zinc-600">-</span>}
            </div>
          )}
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500 dark:text-zinc-400">획득 경험치</span>
            <div className="text-right">
              {vipSimResult
                ? <><span className="font-bold text-orange-600 dark:text-orange-400"><Num n={vipSimResult.gainedExp} /></span><span className="ml-1.5 text-sm text-orange-400 dark:text-orange-500">(+{vipSimResult.gainPct.toFixed(3)}%)</span></>
                : <span className="font-bold text-gray-300 dark:text-zinc-600">-</span>}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500 dark:text-zinc-400">달성 레벨</span>
            <div className="text-right">
              {vipSimResult
                ? <><span className="font-bold text-gray-800 dark:text-zinc-100">Lv.{vipSimResult.finalLevel}</span><span className="ml-1.5 text-sm text-orange-400 dark:text-orange-500">{vipSimResult.finalPct.toFixed(3)}%</span></>
                : <span className="font-bold text-gray-300 dark:text-zinc-600">-</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
