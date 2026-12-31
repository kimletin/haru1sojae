/** 효율표·가성비 순위 위 범례 — 초록 행 배경(한계 수련이 반영된 항목)의 뜻.
 *  초록 줄이 없을 때도 늘 보인다 — 토글을 켜고 끌 때 표가 들썩이지 않게(2026-12-31 사용자 결정).
 *  신규 항목은 배경색이 아니라 New 태그라 범례에 넣지 않는다(태그 글자로 뜻이 보인다).
 *  네모 색은 EfficiencyTab·RankingPanel의 초록 행 배경과 같다. 흰 배경에서도 보이게 테두리를 둘렀다. */
export default function TrainingLegend() {
  return (
    <div className="flex justify-end -mb-2 text-[11px] lg:text-xs text-gray-400 dark:text-zinc-400">
      <span className="inline-flex items-center gap-1">
        <span className="w-3 h-3 rounded-sm border bg-emerald-100/70 dark:bg-emerald-900/45 border-emerald-400 dark:border-emerald-500" />
        한계 수련 영향 항목
      </span>
    </div>
  );
}
