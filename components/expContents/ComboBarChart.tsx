'use client';

// 종합 계산기의 '결과' 카드 — 계획 전체(28일)로 올린 획득 경험치와 달성 레벨.
// 컨텐츠별 경험치 비중 막대그래프는 없앴다(2026-12-31 사용자 요청). 파일 이름은 예전 그대로 둔다.

import CardHeader from '@/components/ui/CardHeader';
import Num from '@/components/ui/Num';
import type { ComboResult } from '@/components/expContents/simMath';

interface Props {
  result: ComboResult | null;
  /** 결과가 없는 까닭(레벨이 비었거나 틀림 등) — 획득 경험치 칸에 보여 준다 */
  reason?: string | null;
  /** 노드를 하나도 안 넣었는가 — 그러면 안내 한 줄만 보여 준다 */
  empty?: boolean;
}

export default function ComboBarChart({ result, reason, empty }: Props) {
  const hasResult = !!result && result.gainPct > 0;

  if (empty) {
    return (
      <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col">
        <CardHeader title="결과" className="shrink-0" />
        <p className="p-4 py-8 text-center text-sm text-gray-300 dark:text-zinc-600">컨텐츠를 추가해주세요</p>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col">
      <CardHeader title="결과" className="shrink-0" />
      <div className="p-4 flex flex-col gap-2.5">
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
  );
}
