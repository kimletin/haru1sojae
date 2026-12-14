'use client';

import CardHeader from '@/components/ui/CardHeader';
import { assetSlug } from '@/lib/assetSlug';
import TooltipWrapper from '@/components/ui/TooltipWrapper';
import type { CharMeta } from '@/types';
import {
  type HistoryPoint,
  type Ranking,
  kstDate,
  computeSlots,
  computeDelta,
  formatDate,
  formatDateKR,
  formatExpKR,
} from '@/components/table/charHistoryUtils';

export type { HistoryPoint, Ranking, RankPoint } from '@/components/table/charHistoryUtils';

interface Props {
  name: string;
  level: number;
  meta: CharMeta | null;
  isEmpty?: boolean;
  history: HistoryPoint[];
  ranking: Ranking | null;
  loading: boolean;
  onOpenDetail?: () => void;
  /** 빈 상태에서만 쓰인다 — 캐릭터 추가 버튼. 주면 버튼이 뜬다 */
  onAdd?: () => void;
}

// 헤더 우측 "상세" 버튼 아이콘 (돋보기, 헤더 아이콘 톤에 맞춤)
function DetailIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8"></circle>
      <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
    </svg>
  );
}

// 보약(사냥/몬스터파크/에픽던전/트레져 보너스)을 아이콘별로 병합 — 예전 InputSummaryCard에서 이동
type MergedBonus = { name: string; icon?: string | null; hx?: number; mp?: number; ep?: number; tr?: number };
function mergeBonuses(meta: CharMeta | null): MergedBonus[] {
  const map = new Map<string, MergedBonus>();
  for (const b of meta?.monsterParkBonuses ?? []) map.set(b.name, { name: b.name, icon: b.icon, mp: b.pct });
  for (const b of meta?.epicDungeonBonuses ?? []) {
    const ex = map.get(b.name);
    if (ex) ex.ep = b.pct; else map.set(b.name, { name: b.name, icon: b.icon, ep: b.pct });
  }
  for (const b of meta?.treasureBonuses ?? []) {
    const ex = map.get(b.name);
    if (ex) ex.tr = b.pct; else map.set(b.name, { name: b.name, icon: b.icon, tr: b.pct });
  }
  for (const b of meta?.huntExpBonuses ?? []) {
    const ex = map.get(b.name);
    if (ex) ex.hx = b.pct; else map.set(b.name, { name: b.name, icon: b.icon, hx: b.pct });
  }
  return Array.from(map.values());
}

export default function CharacterCard({ name, level, meta, isEmpty, history, ranking, loading, onOpenDetail, onAdd }: Props) {
  const hasApi = !!meta?.ocid;
  const todayData = history.find(p => p.date === kstDate(0)) ?? null;
  const slots = computeSlots(history);
  const bonuses = mergeBonuses(meta);

  if (isEmpty) {
    // lg:h-full — 정상 카드와 같이 입력 정보 카드와 높이를 맞춘다(부모가 lg:items-stretch).
    // 빠뜨리면 이 카드만 내용 높이로 잡혀 둘의 높이가 어긋난다.
    return (
      <div className="character-card bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-700 overflow-hidden lg:h-full flex flex-col">
        <CardHeader title="캐릭터 정보" className="shrink-0" />
        {/* 빈 상태에서는 경험치 히스토리 칸을 두지 않고 카드 전체를 안내에 쓴다
            (보여줄 히스토리가 없는데 칸만 비워두면 공간만 먹는다) */}
        <div className="flex px-4 py-4 flex-1 lg:min-h-[185px] items-center justify-center gap-5">
          <div className="w-28 h-28 rounded-xl shrink-0 overflow-hidden bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-2xl text-gray-300 dark:text-zinc-600">?</div>
          <div className="flex flex-col items-center gap-3 min-w-0">
            <p className="text-sm text-gray-400 dark:text-zinc-500 text-center break-keep leading-relaxed">
              아래 표는 <span className="font-semibold text-orange-400 dark:text-orange-300">예시 캐릭터</span> 기준이에요.<br />
              캐릭터를 추가하여 <span className="font-semibold text-orange-400 dark:text-orange-300">정확한 효율</span>을 확인하세요.
            </p>
            {onAdd && (
              <button
                onClick={onAdd}
                className="px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold transition-colors cursor-pointer whitespace-nowrap"
              >캐릭터 추가 +</button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="character-card bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-700 overflow-hidden lg:h-full flex flex-col">
      <CardHeader title="캐릭터 정보" className="relative shrink-0">
        {hasApi && onOpenDetail && (
          <button
            onClick={onOpenDetail}
            aria-label="캐릭터 상세 정보"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-800 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors cursor-pointer"
          >
            <DetailIcon />
          </button>
        )}
      </CardHeader>

      <div className="relative flex flex-col lg:flex-row lg:items-stretch lg:flex-1 lg:min-h-[172px]">
        {/* 좌측: 캐릭터 정보 */}
        <div className="flex flex-col px-4 py-5 lg:py-0 flex-1 min-w-0 justify-center gap-4">
          <div className="flex items-center justify-center gap-5">
            <div className="w-28 h-28 rounded-xl shrink-0 overflow-hidden">
              {meta?.image ? (
                <img src={meta.image} alt={name} className="w-full h-full object-contain scale-[3] -translate-y-[8px]" />
              ) : (
                <div className="w-full h-full bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-2xl text-gray-300 dark:text-zinc-600">?</div>
              )}
            </div>

            <div className="min-w-0 shrink-0">
              <div className="flex items-center gap-1.5 mb-1.5">
                {meta?.world && (
                  <img
                    src={`/worlds/${assetSlug(meta.world.startsWith('챌린저스') ? '챌린저스' : meta.world)}.webp`}
                    alt=""
                    className="w-4 h-4 object-contain shrink-0 -mr-0.5"
                    onError={e => { e.currentTarget.style.display = 'none'; }}
                  />
                )}
                <p className="text-base font-bold text-gray-900 dark:text-zinc-100">{name}</p>
                {meta?.world && <span className="text-xs text-gray-400 dark:text-zinc-500 shrink-0">{meta.world}</span>}
              </div>
              <div className="text-xs space-y-0.5">
                <div className="flex gap-2">
                  <span className="w-6 text-gray-400 dark:text-zinc-500 shrink-0">레벨</span>
                  <span className="text-gray-700 dark:text-zinc-300">
                    {level}
                    {/* 오늘 항목이 있어도 expRate가 null일 수 있어(캐시·API 결측) 값 자체를 확인한다 */}
                    {todayData?.expRate != null
                      ? <span className="text-gray-400 dark:text-zinc-500 ml-1">({todayData.expRate.toFixed(3)}%)</span>
                      : !hasApi && meta?.manualExpRate != null
                        ? <span className="text-gray-400 dark:text-zinc-500 ml-1">({meta.manualExpRate.toFixed(3)}%)</span>
                        : null
                    }
                  </span>
                </div>
                {meta !== null && (
                  <div className="flex gap-2">
                    <span className="w-6 text-gray-400 dark:text-zinc-500 shrink-0">길드</span>
                    {meta.guild
                      ? <span className="text-gray-700 dark:text-zinc-300">{meta.guild}</span>
                      : <span className="text-gray-400 dark:text-zinc-500">없음</span>
                    }
                  </div>
                )}
                {meta?.class && (
                  <div className="flex gap-2">
                    <span className="w-6 text-gray-400 dark:text-zinc-500 shrink-0">직업</span>
                    <span className="text-gray-700 dark:text-zinc-300">{meta.class}</span>
                  </div>
                )}
                {bonuses.length > 0 && (
                  <div className="flex gap-2 items-center pt-0.5">
                    <span className="text-gray-400 dark:text-zinc-500 shrink-0 whitespace-nowrap">보약</span>
                    <div className="flex items-center gap-1 flex-wrap min-w-0">
                      {bonuses.map(b => (
                        <TooltipWrapper
                          key={b.name}
                          tip={<>
                            <div className="text-orange-200 font-semibold mb-0.5">{b.name}</div>
                            {b.hx != null && <div className="text-gray-200">사냥 획득 경험치 <span className="text-orange-300">+{b.hx}%</span></div>}
                            {b.mp != null && <div className="text-gray-200">몬스터파크 추가 경험치 <span className="text-orange-300">+{b.mp}%</span></div>}
                            {b.ep != null && <div className="text-gray-200">에픽 던전 기본 보상 <span className="text-orange-300">+{b.ep}%</span></div>}
                            {b.tr != null && <div className="text-gray-200">트레져 헌터 추가 경험치 <span className="text-orange-300">+{b.tr}%</span></div>}
                          </>}
                        >
                          {b.icon
                            ? <img src={b.icon} alt={b.name} className="w-5 h-5 rounded block" />
                            : <span className="w-5 h-5 flex items-center justify-center text-[10px] font-bold bg-orange-100 dark:bg-orange-900/40 text-orange-500 rounded">E</span>}
                        </TooltipWrapper>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {ranking && (ranking.overall !== null || ranking.world !== null || ranking.class !== null) && (
            <div className="flex justify-center gap-4 text-[11px] text-gray-400 dark:text-zinc-500">
              {ranking.overall !== null && <span>종합 <span className="text-gray-800 dark:text-zinc-100">{ranking.overall.toLocaleString('ko-KR')}위</span></span>}
              {ranking.world !== null && <span>월드 <span className="text-gray-800 dark:text-zinc-100">{ranking.world.toLocaleString('ko-KR')}위</span></span>}
              {ranking.class !== null && <span>직업 <span className="text-gray-800 dark:text-zinc-100">{ranking.class.toLocaleString('ko-KR')}위</span></span>}
            </div>
          )}
        </div>

        <div className="h-px lg:h-auto w-auto lg:w-px bg-gray-100 dark:bg-zinc-700 mx-4 lg:mx-0 lg:my-4" />

        {/* 우측: 경험치 히스토리 */}
        <div className="w-full lg:w-[44%] lg:shrink-0 px-5 py-2 min-w-0 flex flex-col justify-center">
          {/* 타이틀을 막대 영역과 동일한 px-2 + max-w-[234px] mx-auto 컨텍스트에 넣어 가장 왼쪽 막대에 정렬 */}
          <div className="px-2 mb-2 mt-4">
            <p className="text-xs text-gray-700 dark:text-zinc-500 max-w-[234px] mx-auto">
              경험치 히스토리(7일)
              {!hasApi && <span className="ml-1 text-gray-300 dark:text-zinc-600">· API 미연동</span>}
            </p>
          </div>

          {!hasApi ? (
            <div className="flex-1 flex items-center justify-center text-xs text-gray-300 dark:text-zinc-600 text-center leading-relaxed">
              수동 추가된 캐릭터는<br />히스토리를 불러올 수 없습니다
            </div>
          ) : loading && history.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-gray-400 dark:text-zinc-500">
              불러오는 중...
            </div>
          ) : history.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-xs text-gray-400 dark:text-zinc-500 text-center leading-relaxed">
              데이터를 불러올 수 없습니다
            </div>
          ) : (
            <div className="relative pt-3 mb-3 px-2">
              <div className="flex items-end gap-1 h-[100px] justify-between max-w-[234px] mx-auto">
                {slots.map((slot, i) => {
                  const prev = i > 0 ? slots[i - 1] : null;
                  const { deltaRate, deltaExp } = computeDelta(prev, slot);
                  const barTip = slot.expRate !== null ? (
                    <>
                      <div className="text-orange-200">{formatDateKR(slot.date)}</div>
                      <div><span className="text-orange-300">Lv.{slot.level}</span> {slot.expRate.toFixed(3)}% <span className="text-red-400">({deltaRate >= 0 ? '+' : ''}{deltaRate.toFixed(3)}%)</span></div>
                      <div><span className="text-gray-300">획득</span> {formatExpKR(Math.max(deltaExp, 0))}</div>
                    </>
                  ) : null;
                  return (
                  <TooltipWrapper
                    key={slot.date}
                    className="flex-1 min-w-0 max-w-[30px]"
                    tipClassName="leading-relaxed flex flex-col items-start"
                    tip={barTip}
                    followCursor
                  >
                  <div className="flex flex-col items-center gap-1 w-full relative cursor-pointer">
                    <div className="w-full relative flex items-end" style={{ height: 74 }}>
                      {slot.expRate !== null ? (
                        <>
                          {slot.level !== null && (i === 0 || slots.slice(0, i).reverse().find(s => s.level !== null)?.level !== slot.level) && (
                            <span
                              className="absolute left-0 right-0 text-center text-[8px] text-gray-900 dark:text-white leading-none pointer-events-none"
                              style={{ bottom: Math.max((slot.expRate / 100) * 74, 2) + 12 }}
                            >
                              {slot.level}
                            </span>
                          )}
                          <span
                            className="absolute left-0 right-0 text-center text-[8px] text-gray-500 dark:text-zinc-400 leading-none pointer-events-none"
                            style={{ bottom: Math.max((slot.expRate / 100) * 74, 2) + 2 }}
                          >
                            {slot.expRate.toFixed(1)}%
                          </span>
                          <div
                            className="w-full rounded-t bg-orange-400 dark:bg-orange-500 transition-all"
                            style={{ height: Math.max((slot.expRate / 100) * 74, 2) }}
                          />
                        </>
                      ) : (
                        <div className="w-full" />
                      )}
                    </div>
                    {/* 칸이 최대 30px이라 'M/D'는 '10/15'처럼 두 자리/두 자리면 넘친다 → 일자만 표시.
                        단 맨 앞과 달이 바뀌는 1일에는 월을 붙인다(9/29 30 10/1 2 …) */}
                    <span className="text-[9px] text-gray-400 dark:text-zinc-500 w-full text-center whitespace-nowrap">
                      {i === 0 || slot.date.endsWith('-01') ? formatDate(slot.date) : Number(slot.date.slice(8))}
                    </span>
                  </div>
                  </TooltipWrapper>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
