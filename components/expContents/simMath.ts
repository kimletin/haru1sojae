// 경험치 콘텐츠 시뮬레이터 계산 (순수 함수) — ExpContentsTab에서 분리.
import { LEVEL_EXP, MIN_LEVEL, MAX_LEVEL } from '@/data/levelExp';
import { BEYOND_MAX_LEVEL } from '@/data/levelRange';
import { DIVE_MAP_EXP } from '@/data/vipSauna';
import { MEKABERRY_EXP } from '@/data/mekaberry';
import { BLUEBERRY_EXP } from '@/data/blueberry';
import { SUPER_EXP_COUPON } from '@/data/superExpCoupon';
import type { ComboContent } from '@/data/comboContents';

// ─── Simulator helpers ────────────────────────────────────────────────────────

/** 도달 레벨의 경험치% — 목표 계산은 마지막 한 개(또는 5초 한 틱)를 쪼갤 수 없어 목표를 살짝 넘기는데,
 *  최대 레벨에서는 넘친 몫을 담을 곳이 없으므로 0%로 고정한다 */
function finalPctOf(lv: number, absExp: number) {
  if (lv >= MAX_LEVEL) return 0;
  const req = LEVEL_EXP[lv]?.required;
  return req ? (absExp / req) * 100 : 0;
}


export function calcLevelUp(startLevel: number, startExpPct: number, gainedExp: number, beyond = false) {
  if (!LEVEL_EXP[startLevel]) return null;
  const required = LEVEL_EXP[startLevel].required;
  let absExp = (startExpPct / 100) * required;
  let remaining = gainedExp;
  let lv = startLevel;
  while (remaining > 0) {
    const lvReq = LEVEL_EXP[lv]?.required;
    if (!lvReq) break;
    const needed = lvReq - absExp;
    if (remaining >= needed) { remaining -= needed; lv += beyondJump(lv, beyond); absExp = 0; }
    else { absExp += remaining; remaining = 0; }
  }
  return { finalLevel: lv, finalPct: finalPctOf(lv, absExp) };
}

function beyondJump(lv: number, beyond: boolean) {
  return beyond && lv < BEYOND_MAX_LEVEL ? 2 : 1;
}

// 잠수맵은 사우나·리조트가 합쳐져 표가 하나다. 다시 갈라질 때를 대비해 expTable 주입 형태는 남긴다
export function calcVipSaunaByTime(startLevel: number, startExpPct: number, totalSeconds: number, beyond: boolean, expTable: Record<number, number> = DIVE_MAP_EXP) {
  let lv = startLevel;
  let absExp = (startExpPct / 100) * (LEVEL_EXP[lv]?.required ?? 0);
  let remainingTicks = Math.floor(totalSeconds / 5);
  let totalGained = 0;
  while (remainingTicks > 0) {
    const hourExp = expTable[lv];
    const lvReq = LEVEL_EXP[lv]?.required;
    if (!lvReq || !hourExp) break;
    const tickExp = hourExp / 720;
    const expToNext = lvReq - absExp;
    const ticksNeeded = Math.ceil(expToNext / tickExp);
    if (ticksNeeded <= remainingTicks) {
      totalGained += expToNext;
      remainingTicks -= ticksNeeded;
      lv += beyondJump(lv, beyond);
      absExp = 0;
      if (!LEVEL_EXP[lv]) break;
    } else {
      const gained = remainingTicks * tickExp;
      totalGained += gained;
      absExp += gained;
      remainingTicks = 0;
    }
  }
  return { finalLevel: lv, finalPct: finalPctOf(lv, absExp), gainedExp: Math.round(totalGained) };
}

export function calcVipSaunaByTarget(startLevel: number, startExpPct: number, targetLevel: number, beyond: boolean, expTable: Record<number, number> = DIVE_MAP_EXP) {
  if (targetLevel <= startLevel) return null;
  let lv = startLevel;
  let absExp = (startExpPct / 100) * (LEVEL_EXP[lv]?.required ?? 0);
  let totalTicks = 0;
  let totalGained = 0;
  while (lv < targetLevel) {
    const hourExp = expTable[lv];
    const lvReq = LEVEL_EXP[lv]?.required;
    if (!lvReq || !hourExp) break;
    const tickExp = hourExp / 720;
    const expToNext = lvReq - absExp;
    const ticksNeeded = Math.ceil(expToNext / tickExp);
    totalTicks += ticksNeeded;
    const actualExp = ticksNeeded * tickExp;
    totalGained += actualExp;
    absExp = actualExp - expToNext;
    lv += beyondJump(lv, beyond);
  }
  const finalPct = finalPctOf(lv, absExp);
  const totalSeconds = totalTicks * 5;
  const gainPct = (lv - startLevel) * 100 + finalPct - startExpPct;
  return { hours: Math.floor(totalSeconds / 3600), minutes: Math.floor((totalSeconds % 3600) / 60), seconds: totalSeconds % 60, gainedExp: Math.round(totalGained), gainPct, finalLevel: lv, finalPct };
}

// 메카베리 계열(일반/크림슨)은 계산이 동일하고 레벨별 경험치 테이블만 다르다 → expTable로 주입
export function calcMekaberryByCount(startLevel: number, startExpPct: number, count: number, expTable: Record<number, number> = MEKABERRY_EXP) {
  let lv = startLevel;
  let absExp = (startExpPct / 100) * (LEVEL_EXP[lv]?.required ?? 0);
  let remaining = count;
  let levelsGained = 0;
  let totalGained = -absExp;
  while (remaining > 0) {
    const mekaExp = expTable[lv];
    const lvReq = LEVEL_EXP[lv]?.required;
    if (!mekaExp || !lvReq) break;
    const expToNext = lvReq - absExp;
    const countNeeded = Math.ceil(expToNext / mekaExp);
    if (remaining >= countNeeded) {
      remaining -= countNeeded;
      totalGained += lvReq;
      const lastExpToNext = expToNext - (countNeeded - 1) * mekaExp;
      const progress = lastExpToNext / mekaExp;
      const nextLv = lv + 1;
      const nextMekaExp = expTable[nextLv] ?? mekaExp;
      absExp = (1 - progress) * nextMekaExp;
      lv = nextLv;
      levelsGained++;
    } else {
      absExp += remaining * mekaExp;
      remaining = 0;
    }
  }
  totalGained += absExp;
  const finalPct = finalPctOf(lv, absExp);
  const gainPct = levelsGained * 100 + finalPct - startExpPct;
  return { finalLevel: lv, finalPct, gainedExp: Math.round(totalGained), gainPct };
}

export function calcMekaberryByTarget(startLevel: number, startExpPct: number, targetLevel: number, expTable: Record<number, number> = MEKABERRY_EXP) {
  if (targetLevel <= startLevel) return null;
  let lv = startLevel;
  let absExp = (startExpPct / 100) * (LEVEL_EXP[lv]?.required ?? 0);
  let totalCount = 0;
  let levelsGained = 0;
  let totalGained = -absExp;
  while (lv < targetLevel) {
    const mekaExp = expTable[lv];
    const lvReq = LEVEL_EXP[lv]?.required;
    if (!mekaExp || !lvReq) break;
    totalGained += lvReq;
    const expToNext = lvReq - absExp;
    const countNeeded = Math.ceil(expToNext / mekaExp);
    totalCount += countNeeded;
    const lastExpToNext = expToNext - (countNeeded - 1) * mekaExp;
    const progress = lastExpToNext / mekaExp;
    const nextLv = lv + 1;
    const nextMekaExp = expTable[nextLv] ?? mekaExp;
    absExp = (1 - progress) * nextMekaExp;
    lv = nextLv;
    levelsGained++;
  }
  totalGained += absExp;
  const finalPct = finalPctOf(lv, absExp);
  const gainPct = levelsGained * 100 + finalPct - startExpPct;
  return { count: totalCount, gainedExp: Math.round(totalGained), gainPct, finalLevel: lv, finalPct };
}

export function calcBlueberryByCount(startLevel: number, startExpPct: number, count: number, beyond: boolean) {
  let lv = startLevel;
  let absExp = (startExpPct / 100) * (LEVEL_EXP[lv]?.required ?? 0);
  let remaining = count;
  let totalGained = -absExp;
  while (remaining > 0) {
    const blueExp = BLUEBERRY_EXP[lv];
    const lvReq = LEVEL_EXP[lv]?.required;
    if (!blueExp || !lvReq) break;
    const expToNext = lvReq - absExp;
    const countNeeded = Math.ceil(expToNext / blueExp);
    if (remaining >= countNeeded) {
      remaining -= countNeeded;
      totalGained += lvReq;
      const lastExpToNext = expToNext - (countNeeded - 1) * blueExp;
      const progress = lastExpToNext / blueExp;
      const nextLv = lv + beyondJump(lv, beyond);
      const nextBlueExp = BLUEBERRY_EXP[nextLv] ?? blueExp;
      absExp = (1 - progress) * nextBlueExp;
      lv = nextLv;
    } else {
      absExp += remaining * blueExp;
      remaining = 0;
    }
  }
  totalGained += absExp;
  const finalPct = finalPctOf(lv, absExp);
  const gainPct = (lv - startLevel) * 100 + finalPct - startExpPct;
  return { finalLevel: lv, finalPct, gainedExp: Math.round(totalGained), gainPct };
}

export function calcBlueberryByTarget(startLevel: number, startExpPct: number, targetLevel: number, beyond: boolean) {
  if (targetLevel <= startLevel) return null;
  let lv = startLevel;
  let absExp = (startExpPct / 100) * (LEVEL_EXP[lv]?.required ?? 0);
  let totalCount = 0;
  let totalGained = -absExp;
  while (lv < targetLevel) {
    const blueExp = BLUEBERRY_EXP[lv];
    const lvReq = LEVEL_EXP[lv]?.required;
    if (!blueExp || !lvReq) break;
    totalGained += lvReq;
    const expToNext = lvReq - absExp;
    const countNeeded = Math.ceil(expToNext / blueExp);
    totalCount += countNeeded;
    const lastExpToNext = expToNext - (countNeeded - 1) * blueExp;
    const progress = lastExpToNext / blueExp;
    const nextLv = lv + beyondJump(lv, beyond);
    const nextBlueExp = BLUEBERRY_EXP[nextLv] ?? blueExp;
    absExp = (1 - progress) * nextBlueExp;
    lv = nextLv;
  }
  totalGained += absExp;
  const finalPct = finalPctOf(lv, absExp);
  const gainPct = (lv - startLevel) * 100 + finalPct - startExpPct;
  return { count: totalCount, gainedExp: Math.round(totalGained), gainPct, finalLevel: lv, finalPct };
}

/** 한 번에 들어온 경험치가 새 레벨의 필요량보다 커서 남은 몫이 레벨을 더 넘길 때 — 레벨 경계를 넘으며 정리한다.
 *  평소 교환권은 한 개가 한 레벨보다 작아 돌지 않는다. 하이퍼 성장 비약처럼 한 번에 여러 레벨 몫이 들어오는 경우만 돈다.
 *  passed = 넘어온 레벨들의 required 합(버닝으로 건너뛴 레벨은 안 센다) */
export function settleOverflow(lv: number, absExp: number, beyond: boolean): { lv: number; absExp: number; passed: number } {
  let passed = 0;
  for (;;) {
    const req = LEVEL_EXP[lv]?.required;
    if (!req || absExp < req) break;
    absExp -= req;
    passed += req;
    lv += beyondJump(lv, beyond);
  }
  return { lv, absExp, passed };
}

// EXP 교환권은 종류가 늘어도 계산이 동일하고 레벨별 경험치 테이블만 다르다 → expTable로 주입
export function calcCouponByCount(startLevel: number, startExpPct: number, count: number, beyond: boolean, expTable: Record<number, number> = SUPER_EXP_COUPON) {
  let lv = startLevel;
  let absExp = (startExpPct / 100) * (LEVEL_EXP[lv]?.required ?? 0);
  let remaining = count;
  let totalGained = 0;
  while (remaining > 0) {
    const couponExp = expTable[lv];
    const lvReq = LEVEL_EXP[lv]?.required;
    if (!couponExp || !lvReq) break;
    const expToNext = lvReq - absExp;
    const couponsNeeded = Math.ceil(expToNext / couponExp);
    if (remaining >= couponsNeeded) {
      remaining -= couponsNeeded;
      const actualExp = couponsNeeded * couponExp;
      totalGained += actualExp;
      absExp = actualExp - expToNext;
      lv += beyondJump(lv, beyond);
      ({ lv, absExp } = settleOverflow(lv, absExp, beyond));
    } else {
      const gained = remaining * couponExp;
      totalGained += gained;
      absExp += gained;
      remaining = 0;
    }
  }
  const finalPct = finalPctOf(lv, absExp);
  const gainPct = (lv - startLevel) * 100 + finalPct - startExpPct;
  return { finalLevel: lv, finalPct, gainedExp: Math.round(totalGained), gainPct };
}

export function calcCouponByTarget(startLevel: number, startExpPct: number, targetLevel: number, beyond: boolean, expTable: Record<number, number> = SUPER_EXP_COUPON) {
  if (targetLevel <= startLevel) return null;
  let lv = startLevel;
  let absExp = (startExpPct / 100) * (LEVEL_EXP[lv]?.required ?? 0);
  let totalCount = 0;
  let totalGained = 0;
  while (lv < targetLevel) {
    const couponExp = expTable[lv];
    const lvReq = LEVEL_EXP[lv]?.required;
    if (!couponExp || !lvReq) break;
    const expToNext = lvReq - absExp;
    const couponsNeeded = Math.ceil(expToNext / couponExp);
    totalCount += couponsNeeded;
    const actualExp = couponsNeeded * couponExp;
    totalGained += actualExp;
    absExp = actualExp - expToNext;
    lv += beyondJump(lv, beyond);
    ({ lv, absExp } = settleOverflow(lv, absExp, beyond));
  }
  const finalPct = finalPctOf(lv, absExp);
  const gainPct = (lv - startLevel) * 100 + finalPct - startExpPct;
  return { count: totalCount, gainedExp: Math.round(totalGained), gainPct, finalLevel: lv, finalPct };
}

// ─── 부스터류 이벤트 아이템 (혹한의 폭실리언 결정 · 골드리치의 저금통) ──────────────
//
// 교환권·농장과 달리 1개당 경험치가 캐릭터 레벨과 무관하게 일정하다 —
// 기준이 '잡고 있는 사냥터 몹'이라 레벨이 올라도 값이 그대로다(data/boosterItems.ts).
// 그래서 레벨별 표가 아니라 값 하나(perItemExp)를 받는다.
//
// perItemExp = MONSTER_EXP[몬스터 레벨] × 배수.

/** 개수 → 도달 레벨 */
export function calcFlatByCount(startLevel: number, startExpPct: number, count: number, perItemExp: number, beyond: boolean) {
  if (!LEVEL_EXP[startLevel] || perItemExp <= 0) return null;
  let lv = startLevel;
  let absExp = (startExpPct / 100) * LEVEL_EXP[lv].required;
  let remaining = count;
  let totalGained = 0;
  while (remaining > 0) {
    const lvReq = LEVEL_EXP[lv]?.required;
    if (!lvReq) break;
    const expToNext = lvReq - absExp;
    const needed = Math.ceil(expToNext / perItemExp);
    if (remaining >= needed) {
      remaining -= needed;
      const actualExp = needed * perItemExp;
      totalGained += actualExp;
      absExp = actualExp - expToNext;
      lv += beyondJump(lv, beyond);
    } else {
      const gained = remaining * perItemExp;
      totalGained += gained;
      absExp += gained;
      remaining = 0;
    }
  }
  const finalPct = finalPctOf(lv, absExp);
  const gainPct = (lv - startLevel) * 100 + finalPct - startExpPct;
  return { finalLevel: lv, finalPct, gainedExp: Math.round(totalGained), gainPct };
}

/** 목표 레벨 → 필요 개수 */
export function calcFlatByTarget(startLevel: number, startExpPct: number, targetLevel: number, perItemExp: number, beyond: boolean) {
  if (targetLevel <= startLevel || !LEVEL_EXP[startLevel] || perItemExp <= 0) return null;
  let lv = startLevel;
  let absExp = (startExpPct / 100) * LEVEL_EXP[lv].required;
  let totalCount = 0;
  let totalGained = 0;
  while (lv < targetLevel) {
    const lvReq = LEVEL_EXP[lv]?.required;
    if (!lvReq) break;
    const expToNext = lvReq - absExp;
    const needed = Math.ceil(expToNext / perItemExp);
    totalCount += needed;
    const actualExp = needed * perItemExp;
    totalGained += actualExp;
    absExp = actualExp - expToNext;
    lv += beyondJump(lv, beyond);
  }
  const finalPct = finalPctOf(lv, absExp);
  const gainPct = (lv - startLevel) * 100 + finalPct - startExpPct;
  return { count: totalCount, gainedExp: Math.round(totalGained), gainPct, finalLevel: lv, finalPct };
}

// ─── 종합 계산 (/sim/calc) ───────────────────────────────────────────────────
//
// 사용자가 쌓은 블럭 순서 **그대로** 먹인다. 컨텐츠 경험치는 캐릭터 레벨을 따라 커져
// 순서가 결과를 바꾸는데, 그 차이를 직접 짜 보는 것이 이 화면의 목적이라
// 최적 순서를 찾아 주지 않는다(순열 720 + 그리디 탐색은 지웠다).

/** 블럭 하나 — 같은 컨텐츠를 떨어뜨려 두 번 넣을 수 있어 id로 가른다 */
export interface ComboRequest { id: number; content: ComboContent; units: number }

/** 블럭 하나의 결과. 그 자리에서 못 쓴 블럭도 자리를 지킨다(usedUnits 0) */
export interface ComboStep {
  id: number;
  key: string;
  /** 이 노드가 먹인 컨텐츠(에픽·몬파는 노드마다 지역·보약으로 만든 것) */
  content: ComboContent;
  usedUnits: number;
  /** 그 자리에서 못 쓴 몫 — 레벨이 모자라 표에 수치가 없거나 만렙에 닿았다 */
  leftUnits: number;
  /** 이 블럭이 올린 경험치(절대값). 모든 블럭의 합이 ComboResult.gainedExp와 같다(반올림 전 값 — 합을 맞추려고 안 깎는다) */
  gainedExp: number;
  fromLevel: number; fromPct: number;
  toLevel: number;   toPct: number;
}

export interface ComboResult {
  startLevel: number; startPct: number;
  finalLevel: number; finalPct: number;
  /** 올린 경험치 총량(절대값) */
  gainedExp: number;
  /** 올린 양을 레벨 %로 — 3레벨 반이면 350. 막대의 전체 높이가 곧 이 값이다
   *  (버닝으로 건너뛴 레벨도 한 칸을 차지한다 — 레벨축이라 Lv.281을 건너뛰어도 눈금은 남는다) */
  gainPct: number;
  steps: ComboStep[];
}

/** 계산 중 상태. passed = 지나온 레벨들의 required 합(버닝으로 건너뛴 레벨은 안 센다) */
interface ComboState { lv: number; absExp: number; passed: number }

/** 시작점부터 센 누적 경험치.
 *  농장은 레벨업 때 남은 몫을 새 레벨 값으로 다시 매겨 경험치가 보존되지 않는다 —
 *  그래서 구간마다 더하지 않고 '지나온 레벨들 + 진행도 − 시작 진행도'로 센다
 *  (컨텐츠별 시뮬레이터의 totalGained와 같은 셈법이다) */
function cumExp(st: ComboState, startAbs: number): number {
  return st.passed - startAbs + st.absExp;
}

function perUnitExp(c: ComboContent, lv: number): number | null {
  const v = c.table[lv];
  return v ? v / c.expDivisor : null;
}

/** 한 컨텐츠를 units만큼(또는 더 못 쓸 때까지) 먹인다. state를 직접 고치고 남은 수를 돌려준다. */
function consume(st: ComboState, c: ComboContent, units: number, beyond: boolean): number {
  if (c.lump) return consumeLump(st, c, units, beyond);
  let remaining = units;
  while (remaining > 0) {
    const per = perUnitExp(c, st.lv);
    const lvReq = LEVEL_EXP[st.lv]?.required;
    // per가 없으면 그 레벨엔 이 컨텐츠 수치가 없다(메카베리를 280 미만에서 쓰는 경우),
    // lvReq가 없으면 만렙이다 — 둘 다 더 진행할 수 없다
    if (!per || !lvReq) break;
    const expToNext = lvReq - st.absExp;
    const needed = Math.ceil(expToNext / per);
    if (remaining < needed) {
      st.absExp += remaining * per;
      return 0;
    }
    remaining -= needed;
    st.passed += lvReq;
    const nextLv = st.lv + beyondJump(st.lv, beyond);
    if (c.overflow === 'rescale') {
      // 마지막 1개 중 레벨업에 쓰인 비율만큼만 소모된 것으로 보고, 남은 비율을 새 레벨 값으로 환산
      const progress = (expToNext - (needed - 1) * per) / per;
      const nextPer = perUnitExp(c, nextLv) ?? per;
      st.absExp = (1 - progress) * nextPer;
    } else {
      st.absExp = needed * per - expToNext;
    }
    st.lv = nextLv;
    if (c.overflow !== 'rescale') {
      const settled = settleOverflow(st.lv, st.absExp, beyond);
      st.lv = settled.lv; st.absExp = settled.absExp; st.passed += settled.passed;
    }
    if (!LEVEL_EXP[st.lv]) { st.absExp = 0; break; }  // 만렙 초과 — 남은 건 못 쓴다
  }
  return remaining;
}

/** 사냥처럼 '통째로 넣을 경험치'(table 값 × 횟수)를 레벨업을 넘어가며 다 쓴다. 개수를 세지 않아 나눗셈·올림이 없다.
 *  남은 몫은 쓰지 못한 횟수의 비율(0~1)로 돌려준다 — 만렙에 닿아 일부만 쓴 경우를 '일부 썼다'로 읽게 하려는 것이다 */
function consumeLump(st: ComboState, c: ComboContent, units: number, beyond: boolean): number {
  const total = c.table[st.lv];
  if (!total) return units;
  let remaining = total * units;
  while (remaining > 0) {
    const lvReq = LEVEL_EXP[st.lv]?.required;
    if (!lvReq) break;                      // 만렙
    const needed = lvReq - st.absExp;
    // 사냥의 시작 칸에는 화면에 보이는 소수 셋째 자리까지로 반올림한 값이 들어가서, 실제 위치와 0.001%쯤 어긋난다.
    // 그 어긋남 때문에 '다음 레벨 0%'까지 쓴 사냥이 'Lv.284 100.000%'에서 멈추지 않게, 레벨 경계의 0.001% 안쪽은 넘은 것으로 본다
    // (화면 표기가 같은 자리라 사용자에게 보이는 차이는 없다)
    if (remaining < needed - lvReq * 1e-5) { st.absExp += remaining; return 0; }
    remaining -= needed;
    st.passed += lvReq;
    st.lv += beyondJump(st.lv, beyond);
    st.absExp = 0;
    if (!LEVEL_EXP[st.lv]) break;           // 만렙 초과 — 남은 건 못 쓴다
  }
  return (Math.max(0, remaining) / total) * (units > 0 ? 1 : 0);
}

/** 쌓은 순서 그대로 먹여 블럭마다의 결과를 돌려준다. 수량이 빈 블럭도 자리를 지킨다. */
export function calcComboInOrder(startLevel: number, startExpPct: number, blocks: ComboRequest[], beyond: boolean): ComboResult | null {
  const startReq = LEVEL_EXP[startLevel]?.required;
  if (!startReq) return null;
  const startAbs = (startExpPct / 100) * startReq;
  const st: ComboState = { lv: startLevel, absExp: startAbs, passed: 0 };
  const steps: ComboStep[] = [];
  for (const b of blocks) {
    const fromLevel = st.lv;
    const fromPct = finalPctOf(st.lv, st.absExp);
    const expBefore = cumExp(st, startAbs);
    const left = b.units > 0 ? consume(st, b.content, b.units, beyond) : 0;
    steps.push({
      id: b.id,
      key: b.content.key,
      content: b.content,
      usedUnits: b.units - left,
      leftUnits: left,
      // 구간마다 '누적 − 직전 누적'으로 센다 — 더하면 총량과 정확히 맞는다(농장의 다시 환산 때문에 단순 합은 어긋난다)
      gainedExp: cumExp(st, startAbs) - expBefore,
      fromLevel, fromPct,
      toLevel: st.lv, toPct: finalPctOf(st.lv, st.absExp),
    });
  }
  const finalPct = finalPctOf(st.lv, st.absExp);
  return {
    startLevel, startPct: startExpPct,
    finalLevel: st.lv, finalPct,
    gainedExp: Math.round(cumExp(st, startAbs)),
    gainPct: (st.lv - startLevel) * 100 + finalPct - startExpPct,
    steps,
  };
}
