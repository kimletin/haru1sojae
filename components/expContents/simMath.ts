// 경험치 콘텐츠 시뮬레이터 계산 (순수 함수) — ExpContentsTab에서 분리.
import { LEVEL_EXP, MIN_LEVEL, MAX_LEVEL } from '@/data/levelExp';
import { BEYOND_MAX_LEVEL } from '@/data/levelRange';
import { DIVE_MAP_EXP } from '@/data/vipSauna';
import { MEKABERRY_EXP } from '@/data/mekaberry';
import { BLUEBERRY_EXP } from '@/data/blueberry';
import { SUPER_EXP_COUPON } from '@/data/superExpCoupon';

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
