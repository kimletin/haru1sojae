// 종합 계산기(캘린더) — 날짜마다 넣은 노드, 요일 규칙, 저장.
// 횟수 제한(에픽 던전 주 1회 등)은 검사하지 않는다 — 사용자가 알아서 넣는다(2026-12-31 사용자 결정). 화면은 오늘부터 28일.
// 화면은 components/expContents/ComboCalendar*.tsx, 계산은 simMath.calcComboInOrder를 그대로 쓴다.
//
// - 날짜는 사용자 기기의 날짜(로컬) 'YYYY-MM-DD' 문자열로 센다. 메이플의 일·주 초기화가 0시(KST)라 날짜 칸과 맞는다.
// - 계산은 오늘부터 날짜 순서대로, 같은 날 안에서는 넣은 순서대로 이어서 한다. 오늘 이전 날짜는 계산에서 뺀다.
// - 계획은 캐릭터 슬롯마다 따로 브라우저에 저장한다(슬롯 순서대로 된 배열). 슬롯을 지우거나 옮기면 PageClient가
//   removeComboPlanAt·moveComboPlan으로 함께 옮긴다 — ocid가 없는(직접 추가한) 캐릭터도 계획이 따라간다.
//   캐릭터가 없으면 아무것도 남기지 않는다 — 화면에 떠 있는 동안만 있고, 다른 메뉴로 가면 사라진다(2026-12-31 사용자 결정).
//   시작 레벨·경험치와 보약은 캐릭터 슬롯 값을 따른다(2026-12-31 사용자 결정).

import type { ComboBlock, SundayType } from '@/types';
import { HUNT_KEY, MP_KEY, isKnownComboKey } from '@/data/comboContents';

/** 날짜 → 그날 넣은 노드(넣은 순서). 노드 id는 계획 전체에서 겹치지 않는다(계산 결과를 id로 되찾는다) */
export type ComboDays = Record<string, ComboBlock[]>;

export const COMBO_PLANS_KEY = 'haru1sojae-combo-plans';

// ── 날짜 ─────────────────────────────────────────────

const pad2 = (n: number) => String(n).padStart(2, '0');

/** Date → 'YYYY-MM-DD'(기기 날짜 기준) */
export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** 'YYYY-MM-DD' → 그날 0시 Date(기기 날짜 기준) */
export function parseDateKey(k: string): Date {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export const todayKey = (): string => dateKey(new Date());

/** 그 날짜에서 n일 뒤(음수면 앞) */
export function addDays(k: string, n: number): string {
  const d = parseDateKey(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}

/** 요일 0(일)~6(토) */
export const weekdayOf = (k: string): number => parseDateKey(k).getDay();

/** 달력에 보이는 날 수 — 오늘 포함 28일 */
export const CALENDAR_DAYS = 28;

/** 달력의 날짜들 — 오늘부터 28일 */
export function calendarKeys(fromKey: string): string[] {
  return Array.from({ length: CALENDAR_DAYS }, (_, i) => addDays(fromKey, i));
}

// ── 요일 규칙 ────────────────────────────────────────

/** 몬스터파크 요일 — 날짜로 정한다. 일요일에만 '썬데이'를 고를 수 있다(썬데이 메이플은 일요일 이벤트).
 *  평일·토요일 칸에 '썬데이'·'일요일'로 저장돼 있어도 '평일·토'로 센다(노드를 다른 날로 옮긴 경우) */
export function mpSundayFor(k: string, chosen?: SundayType): SundayType {
  if (weekdayOf(k) !== 0) return '평일·토';
  return chosen === '썬데이' ? '썬데이' : '일요일';
}

// ── 계산 순서 ────────────────────────────────────────

/** 계산에 넣을 노드(날짜 순 → 그날 넣은 순). 달력에 보이는 28일(fromKey = 오늘부터)만 센다.
 *  사냥(뺀 컨텐츠)·끝난 이벤트처럼 지금 없는 컨텐츠는 거른다. 몬파 요일은 날짜로 맞춘다 */
export function planBlocksInOrder(days: ComboDays, fromKey: string): { day: string; block: ComboBlock }[] {
  const out: { day: string; block: ComboBlock }[] = [];
  const lastKey = addDays(fromKey, CALENDAR_DAYS - 1);
  for (const k of Object.keys(days).filter(k => k >= fromKey && k <= lastKey).sort()) {
    for (const b of days[k]) {
      if (!isUsableKey(b.key)) continue;
      out.push({ day: k, block: b.key === MP_KEY ? { ...b, sunday: mpSundayFor(k, b.sunday) } : b });
    }
  }
  return out;
}

/** 캘린더에서 쓸 수 있는 컨텐츠인가 — 사냥은 뺐다(2026-12-31, 사냥 로직을 다시 짤 때까지) */
export const isUsableKey = (key: string): boolean => key !== HUNT_KEY && isKnownComboKey(key);

/** 새 노드 id — 계획 전체에서 가장 큰 id 다음 수 */
export function nextBlockId(days: ComboDays): number {
  let m = 0;
  for (const list of Object.values(days)) for (const b of list) m = Math.max(m, b.id);
  return m + 1;
}

// ── 저장 ─────────────────────────────────────────────

/** 캐릭터 슬롯별 저장본(슬롯 순서). 깨졌거나 없으면 빈 배열 */
function loadAll(): ComboDays[] {
  try {
    const raw = localStorage.getItem(COMBO_PLANS_KEY);
    const v = raw ? JSON.parse(raw) : [];
    return Array.isArray(v) ? v.map(cleanDays) : [];
  } catch {
    return [];
  }
}

function saveAll(all: ComboDays[]): void {
  try {
    localStorage.setItem(COMBO_PLANS_KEY, JSON.stringify(all));
    // 개발 중에 잠깐 쓰던 '계획 하나' 저장본 — 남아 있으면 치운다(배포된 적 없음)
    localStorage.removeItem('haru1sojae-combo-plan');
  } catch {}
}

/** 그 슬롯의 계획. slot이 null이면(캐릭터 없음) 늘 빈 계획 */
export function loadComboPlan(slot: number | null): ComboDays {
  if (slot == null) return {};
  return loadAll()[slot] ?? {};
}

export function saveComboPlan(slot: number | null, days: ComboDays): void {
  if (slot == null) return; // 캐릭터가 없으면 남기지 않는다
  const all = loadAll();
  while (all.length <= slot) all.push({});
  all[slot] = days;
  saveAll(all);
}

/** 캐릭터 슬롯을 지울 때 — 그 슬롯의 계획을 지우고 뒤 슬롯들을 한 칸씩 당긴다 */
export function removeComboPlanAt(idx: number): void {
  const all = loadAll();
  if (idx >= all.length) return;
  all.splice(idx, 1);
  saveAll(all);
}

/** 캐릭터 슬롯 순서를 바꿀 때 — 계획도 같이 옮긴다 */
export function moveComboPlan(from: number, to: number): void {
  const all = loadAll();
  while (all.length <= Math.max(from, to)) all.push({});
  const [m] = all.splice(from, 1);
  all.splice(to, 0, m);
  saveAll(all);
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function cleanDays(v: unknown): ComboDays {
  const out: ComboDays = {};
  if (!v || typeof v !== 'object') return out;
  for (const [k, list] of Object.entries(v as Record<string, unknown>)) {
    if (!DATE_RE.test(k) || !Array.isArray(list)) continue;
    const blocks = list.filter((b): b is ComboBlock =>
      !!b && typeof b === 'object' && typeof (b as ComboBlock).id === 'number' && typeof (b as ComboBlock).key === 'string');
    if (blocks.length) out[k] = blocks.map(b => ({ ...b, amount: typeof b.amount === 'string' ? b.amount : '' }));
  }
  return out;
}

// ── 화면 표기 ────────────────────────────────────────

const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'] as const;
export const weekdayLabel = (k: string): string => WEEKDAY_LABELS[weekdayOf(k)];

/** 달력 칸 위 — '12/31' */
export function shortDateLabel(k: string): string {
  const d = parseDateKey(k);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

/** 날짜 창 제목 — '12월 31일 (목)' */
export function longDateLabel(k: string): string {
  const d = parseDateKey(k);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${weekdayLabel(k)})`;
}

/** 그날 몬스터파크 노드 창의 요일 버튼 — 일요일만 일요일·썬데이 중에 고른다 */
export function mpSundayChoicesFor(k: string): readonly SundayType[] {
  return weekdayOf(k) === 0 ? ['일요일', '썬데이'] : ['평일·토'];
}
