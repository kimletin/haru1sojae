import { PENDING_VALUES } from '@/data/pendingValues';

/** 아직 실측하지 못한 값이 있다고 알리는 상단 공지 — 항상 펼쳐 둔다.
 *  항목 이름만 번호와 함께 보여 준다(사유는 data/pendingValues.ts의 note에 적어 두고 화면에는 안 쓴다).
 *  data/pendingValues.ts가 비면 아무것도 그리지 않는다. */
export default function PendingNotice() {
  if (PENDING_VALUES.length === 0) return null;

  return (
    <div className="rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-900/20 px-2.5 py-1.5">
      <div className="flex items-center gap-1.5">
        <span className="text-[11px] shrink-0">⚠️</span>
        <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 whitespace-nowrap">
          아직 확인되지 않은 값 {PENDING_VALUES.length}건
        </span>
        {/* 문의 창구는 사이트 하단과 같은 카카오톡 오픈채팅 */}
        <a
          href="https://open.kakao.com/me/letin_k"
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 px-1.5 py-0.5 rounded border border-amber-400 dark:border-amber-600 bg-white/70 dark:bg-amber-900/30 text-[10px] font-bold text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/60 transition-colors cursor-pointer"
        >
          제보하기
        </a>
      </div>
      <ol className="mt-1 space-y-0.5">
        {PENDING_VALUES.map((v, i) => (
          <li key={v.item} className="text-[11px] leading-relaxed text-amber-900 dark:text-amber-200/90">
            <span className="text-amber-700 dark:text-amber-300/70">{i + 1}. </span>
            <span className="font-semibold">{v.item}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
