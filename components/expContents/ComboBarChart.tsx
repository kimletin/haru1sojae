'use client';

// 종합 계산기의 '결과' 카드 — 올린 경험치 중 어느 컨텐츠가 얼마를 차지했는지 한눈에 보여 주고, 맨 아래에 획득 경험치·달성 레벨을 둔다.
// 왼쪽 막대는 컨텐츠별로 합쳐(같은 컨텐츠를 두 번 넣어도, 에픽 던전·몬파는 지역이 달라도 한 칸) 비중이 큰 것부터 위에서 아래로 쌓고,
// 칸 높이가 올린 경험치량(절대값)에 정확히 비례한다. 오른쪽 줄은 칸 수만큼 고르게 펼치고, 막대 칸과 줄을 곡선 리본으로 이어 준다 —
// 얇은 칸도 어느 줄인지 따라가 읽을 수 있다. 막대·리본·줄은 한 덩어리로 카드 가운데에 둔다.
// 하나도 못 쓴 노드는 올린 경험치가 0이라 칸도 줄도 생기지 않는다.

import { useId } from 'react';
import CardHeader from '@/components/ui/CardHeader';
import Num from '@/components/ui/Num';
import { assetSlug } from '@/lib/assetSlug';
import type { ComboResult } from '@/components/expContents/simMath';
import { COMBO_PICKER, comboLabel, type ComboContent } from '@/data/comboContents';

/** 막대 폭 · 막대와 줄 사이 리본 폭 · 칸 사이 틈(px) */
const BAR_W = 64;
const RIB_W = 36;
const GAP = 3;
/** 리본이 줄에 닿는 쪽의 두께(px) */
const RIB_END_H = 10;
/** 줄 하나의 최소 높이 · 막대 몸통의 최소 높이(px) — 노드가 적으면 몸통을 이만큼 세우고 줄을 고르게 펼친다 */
const MIN_ROW_H = 52;
const MIN_BODY_H = 420;
/** 칸 안에 비중(%)을 넣을 최소 높이(px) · 아이콘까지 넣을 최소 높이(px) — 이보다 얇으면 오른쪽 줄에서만 읽는다 */
const LABEL_MIN_H = 16;
const ICON_MIN_H = 44;

interface Props {
  result: ComboResult | null;
  /** 결과가 없는 까닭(레벨이 비었거나 틀림 등) — 획득 경험치 칸에 보여 준다 */
  reason?: string | null;
  /** 노드를 하나도 안 넣었는가 — 그러면 안내 한 줄만 보여 준다(막대 틀·획득 경험치·달성 레벨 없이) */
  empty?: boolean;
}

export default function ComboBarChart({ result, reason, empty }: Props) {
  // useId는 ':r1:'처럼 콜론이 있어 url(#…)에 쓰면 어긋날 수 있다 — 걷어 낸다
  const gid = 'sheen' + useId().replace(/[^a-zA-Z0-9]/g, '');

  const total = result?.steps.reduce((s, x) => s + Math.max(0, x.gainedExp), 0) ?? 0;
  // 컨텐츠별로 합친다 — 같은 컨텐츠를 두 번 넣어도 한 칸이다(순서가 아니라 어느 컨텐츠가 얼마를 차지했는지 보는 카드).
  // 에픽 던전·몬파는 지역·단계·요일이 달라도 하나로 합치고, 이름·아이콘은 컨텐츠 고르는 칸의 것을 쓴다. 비중이 큰 것부터 위에서 아래로
  const merged = new Map<string, { id: string; gainedExp: number; content: ComboContent }>();
  for (const s of result?.steps ?? []) {
    if (!s.content || s.gainedExp <= 0) continue;
    const k = s.content.key;
    const cur = merged.get(k);
    if (cur) cur.gainedExp += s.gainedExp;
    else {
      const pick = COMBO_PICKER.find(p => p.key === k);
      merged.set(k, { id: k, gainedExp: s.gainedExp, content: pick ? { ...s.content, short: comboLabel(pick).replace(/\n/g, ' '), icon: pick.icon } : s.content });
    }
  }
  const segments = [...merged.values()]
    .sort((a, b) => b.gainedExp - a.gainedExp)
    .map(g => ({ step: g, content: g.content }));
  const hasResult = !!result && result.gainPct > 0;
  const n = segments.length;
  const hasData = !!result && total > 0 && n > 0;

  // 기하 — 막대는 틈을 뺀 높이를 경험치 비율대로 나눈다. 얇은 칸이 사라지지 않게 3px은 보장한다
  const bodyH = Math.max(MIN_BODY_H, n * MIN_ROW_H);
  const rowH = n > 0 ? bodyH / n : MIN_ROW_H;
  const avail = bodyH - GAP * Math.max(0, n - 1);
  let cursor = 0;
  const geo = segments.map(({ step, content }, i) => {
    const share = step.gainedExp / total;
    const h = Math.max(3, share * avail);
    const top = cursor;
    cursor += h + GAP;
    return { step, content: content!, share, top, h, rowC: i * rowH + rowH / 2 };
  });
  const svgH = Math.max(bodyH, cursor - GAP);

  // 노드를 하나도 안 넣었으면 안내만 — 막대 틀과 결과(획득 경험치·달성 레벨)는 노드가 생긴 뒤에 보여 준다
  if (empty) {
    return (
      <div className="flex-1 bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col">
        <CardHeader title="결과" className="shrink-0" />
        {/* 왼쪽 카드와 높이가 같아지면(lg~) 안내는 그 가운데에 온다 */}
        <p className="flex-1 flex items-center justify-center p-4 py-16 text-center text-sm text-gray-300 dark:text-zinc-600">컨텐츠를 추가해주세요</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col">
      <CardHeader title="결과" className="shrink-0" />
      <div className="p-4">
        {/* 막대 그래프 제목 — 왼쪽 카드의 '레벨업 루트' 제목과 같은 모양 */}
        <p className="text-sm font-bold text-orange-500 dark:text-orange-400 mb-3">경험치 비중</p>
        {!hasData ? (
          // 올린 경험치가 없어도 막대 자리는 보여 준다 — 비어 있는 틀(실선) + 안내. 막대와 오른쪽 내용을 한 덩어리로 카드 가운데에 둔다
          <div className="flex items-center w-fit mx-auto">
            <div
              className="shrink-0 rounded-md border-2 border-gray-200 dark:border-zinc-700"
              style={{ width: BAR_W, height: MIN_BODY_H }}
              aria-hidden
            />
            <p className="shrink-0 w-[236px] pl-[52px] text-sm text-gray-300 dark:text-zinc-600 leading-snug">
              컨텐츠를 추가해주세요
            </p>
          </div>
        ) : (
          // 막대 + 리본 + 오른쪽 줄을 한 덩어리로 카드 가운데에 둔다(오른쪽 줄 폭을 고정해야 덩어리 폭이 정해진다)
          <div className="flex w-fit mx-auto">
            {/* 막대 + 리본 — 한 장의 SVG로 그려야 칸과 리본의 좌표가 어긋나지 않는다 */}
            <svg width={BAR_W + RIB_W} height={svgH} className="shrink-0" aria-hidden>
              <defs>
                <linearGradient id={gid} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
                  <stop offset="1" stopColor="#fff" stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* 리본 — 막대 칸에서 오른쪽 줄로. 칸 아래에 깔리게 먼저 그린다 */}
              {geo.map(g => {
                const mid = BAR_W + RIB_W / 2;
                const ya = g.rowC - RIB_END_H / 2;
                const yb = g.rowC + RIB_END_H / 2;
                const d =
                  `M ${BAR_W - 4} ${g.top} ` +
                  `C ${mid} ${g.top}, ${mid} ${ya}, ${BAR_W + RIB_W} ${ya} ` +
                  `L ${BAR_W + RIB_W} ${yb} ` +
                  `C ${mid} ${yb}, ${mid} ${g.top + g.h}, ${BAR_W - 4} ${g.top + g.h} Z`;
                return <path key={g.step.id} d={d} fill={g.content.color} fillOpacity="0.22" />;
              })}

              {/* 막대 칸 */}
              {geo.map(g => {
                const cx = BAR_W / 2;
                const cy = g.top + g.h / 2;
                const pct = `${(g.share * 100).toFixed(g.share >= 0.1 ? 0 : 1)}%`;
                const rx = Math.min(6, g.h / 2);
                return (
                  <g key={g.step.id}>
                    <rect x={0} y={g.top} width={BAR_W} height={g.h} rx={rx} fill={g.content.color} />
                    <rect x={0} y={g.top} width={BAR_W} height={g.h} rx={rx} fill={`url(#${gid})`} />
                    {g.h >= ICON_MIN_H && (
                      <image href={`/icons/${assetSlug(g.content.icon)}.png`} x={cx - 10} y={cy - 17} width={20} height={20} />
                    )}
                    {g.h >= LABEL_MIN_H && (
                      <text
                        x={cx}
                        y={g.h >= ICON_MIN_H ? cy + 14 : cy + 3.5}
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="700"
                        fill="#fff"
                      >{pct}</text>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* 오른쪽 줄 — 이름 · 비중 · 비중만큼 찬 가는 바. 칸 수만큼 고르게 펼친다 */}
            <ul className="shrink-0 w-[200px]" style={{ height: svgH }}>
              {geo.map(g => (
                <li key={g.step.id} className="flex flex-col justify-center gap-1.5 min-w-0" style={{ height: rowH }}>
                  <div className="flex items-center gap-2 min-w-0">
                    <img src={`/icons/${assetSlug(g.content.icon)}.png`} alt="" className="w-6 h-6 shrink-0 object-contain" />
                    <span className="flex-1 min-w-0 truncate text-[12px] font-semibold text-gray-700 dark:text-zinc-300">{g.content.short}</span>
                    <span className="shrink-0 text-[14px] font-bold text-gray-900 dark:text-zinc-100">{(g.share * 100).toFixed(1)}%</span>
                  </div>
                  <div className="h-1 rounded-full bg-gray-100 dark:bg-zinc-700 overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${g.share * 100}%`, backgroundColor: g.content.color }} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* 결과 — 막대 아래 */}
        <div className="flex flex-col gap-2.5 border-t border-gray-100 dark:border-zinc-700 pt-3 mt-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500 dark:text-zinc-400">획득 경험치</span>
            <div className="text-right">
              {hasResult
                ? <><span className="font-bold text-orange-600 dark:text-orange-400"><Num n={result!.gainedExp} /></span><span className="ml-1.5 text-sm text-orange-400 dark:text-orange-500">(+{result!.gainPct.toFixed(3)}%)</span></>
                : <span className="font-bold text-gray-300 dark:text-zinc-600">{reason ?? '-'}</span>}
            </div>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-500 dark:text-zinc-400">달성 레벨</span>
            <div className="text-right">
              {hasResult
                ? <><span className="font-bold text-gray-800 dark:text-zinc-100">Lv.{result!.finalLevel}</span><span className="ml-1.5 text-sm text-orange-400 dark:text-orange-500">{result!.finalPct.toFixed(3)}%</span></>
                : <span className="font-bold text-gray-300 dark:text-zinc-600">-</span>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
