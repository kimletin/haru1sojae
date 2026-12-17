// 동렙몹 경험치에서 유도되는 표들을 한꺼번에 찍어낸다.
//   data/vipSauna.ts · data/desertSnow.ts · data/superExpCoupon.ts
//   data/blueberry.ts · data/mekaberry.ts · data/crimsonMekaberry.ts
// 실행: npx tsx scripts/gen-mob-derived.mts
//
// ── 규칙 ──
//   잠수맵 사우나/리조트  1시간 = 동렙몹 × 201,400   (= 9.5 × 9,600마리 × 53/24)
//   잠수맵 사막의 함박눈  1시간 = 동렙몹 × 3,900     (사우나/리조트의 1.93644%)
//   상급 EXP 교환권       1장   = ceil(동렙몹 × 225 ÷ 1,000) × 1,000
//   농장 입장권           1회   = 동렙몹 × 구간별 배수 (FARMS 참고, 전부 정수로 떨어진다)
//
//   잠수맵 화면의 5초당 표시값 = ceil(1시간 값 ÷ 720)   (1시간 = 5초 × 720틱, 틱마다 올림)
//
// ── 검증 ──
//   잠수맵: 인게임 표 90개 레벨(260~349)의 5초값과 두 종류 모두 정수까지 일치.
//   교환권: Lv.260~290 31개 + Lv.291 실측(1,090,578,000) + Lv.303 실측(2,783,639,000) 일치.
//   농장: 기존 표(블루베리 260~279 · 메카베리·크림슨 280~299)가 위 배수와 나머지 없이 일치.
//     블루베리의 예전 280~299 상한값도 몹[279] × 712,800과 정확히 같다.
//
// 손으로 적어 두면 어긋난다 — 예전 잠수맵 표는 260~294가 인게임 값과 달랐고(Lv.260은 18,020 차이),
// 교환권은 291~299가 옛 상한값(Lv.290 고정)에 머물러 있었다. 둘 다 이 스크립트로 바로잡았다.
import fs from 'fs';
import path from 'path';
import { MONSTER_EXP, MOB_EXP_CAP_LEVEL, mobExpFor } from '../data/monsterExp';
import { MIN_LEVEL, MAX_LEVEL } from '../data/levelRange';

const LAST = MAX_LEVEL - 1;

// 몹 경험치 표가 끝나는 레벨(MOB_EXP_CAP_LEVEL) 위로는 그 값이 그대로 이어진다.
// 인게임 표도 Lv.309 값에서 41개 레벨 내내 멈춰 있다.
const missing: number[] = [];
for (let lv = MIN_LEVEL; lv <= Math.min(LAST, MOB_EXP_CAP_LEVEL); lv++) {
  if (MONSTER_EXP[lv] == null) missing.push(lv);
}
if (missing.length) console.log(`⚠ MONSTER_EXP에 빈 레벨이 있어 그만큼 표도 빈다: ${missing.join(', ')}`);

/** 레벨별 값을 5개씩 줄 맞춰 찍는다 */
function block(value: (mob: number) => number, pad: number): string {
  const lines: string[] = [];
  for (let start = MIN_LEVEL; start <= LAST; start += 5) {
    const cells: string[] = [];
    for (let lv = start; lv < start + 5 && lv <= LAST; lv++) {
      const mob = mobExpFor(lv);
      if (mob == null) continue;
      cells.push(`${lv}: ${value(mob)},`.padEnd(pad));
    }
    if (cells.length) lines.push('  ' + cells.join(' ').trimEnd());
  }
  return lines.join('\n');
}

/** 농장 입장권 — 레벨 구간마다 배수가 다르다(동렙몹 × 배수).
 *  배수는 9,600마리 기준 환산값으로 보인다 — 712,800 = 9,600 × 74.25
 *
 *  블루베리 260~269는 12/16까지 475,200이었는데 12/17 패치 뒤 712,800으로 바뀌었다.
 *    실측 Lv.268 51.756% → Lv.270 6.740%(버닝 BEYOND MAX라 269를 건너뜀) = 몹 × 712,793 (오차 0.001%),
 *    Lv.262 → 264(시작 %를 61.06으로 보면 712,800, 적힌 60.6이면 717,408)로 두 점이 같은 쪽을 가리킨다.
 *    260~267 값은 직접 재지 못했고 같은 배수라고 본다.
 *
 *  cap = 그 레벨 값에서 멈춘다(그 위는 전부 같은 값).
 *    블루베리도 2026-12-17에 284로 열렸다(패치 노트: 285레벨 이상은 284와 동일).
 *    280~284는 270~279와 같은 712,800 — Lv.280 총량 2,449,200,045,600(= 몹 3,436,027 × 712,800)으로 확인했고,
 *    281~284는 같은 배수가 이어진다고 본다.
 *    메카베리·크림슨은 300레벨 이상으로 열렸고 309에서 멈춘다(패치 노트 명시).
 *
 *  ⚠ 300~309 구간은 마지막 배수가 그대로 이어진다고 보고 찍는다 — 구간 경계가
 *    260·270·280·285·290으로 불규칙해서 300에서 또 올랐을 가능성은 남아 있다.
 *    2026-12-14 기준 300레벨 이상 실측 수단이 없어 확인을 미뤄 둔 상태다(사용자 판단).
 *    실측값이 하나라도 나오면 tiers에 구간을 더하고 이 스크립트를 다시 돌리면 된다.
 *
 *  tiers = [구간 시작 레벨, 배수] — 낮은 레벨부터 적는다. */
const FARMS: { file: string; name: string; label: string; from: number; cap: number;
               capWhy: string; tiers: [number, number][] }[] = [
  // 상한 284는 2026-12-17 패치 노트("285레벨 이상은 284레벨과 동일"). 280~284 배수는 270~279와 같다(Lv.280 실측).
  { file: 'blueberry.ts', name: 'BLUEBERRY_EXP', label: '블루베리 농장', from: 260, cap: 284,
    capWhy: '2026-12-17 패치 노트가 명시한 상한이다. 280~284는 270~279와 같은 배수(Lv.280 실측).',
    tiers: [[260, 712_800]] },
  { file: 'mekaberry.ts', name: 'MEKABERRY_EXP', label: '메카베리 농장', from: 280, cap: MOB_EXP_CAP_LEVEL,
    capWhy: '2026-12-17 패치 노트가 명시한 상한이다.',
    tiers: [[280, 950_400], [285, 1_267_200], [290, 1_372_800]] },
  { file: 'crimsonMekaberry.ts', name: 'CRIMSON_MEKABERRY_EXP', label: '크림슨 메카베리 농장', from: 280, cap: MOB_EXP_CAP_LEVEL,
    capWhy: '2026-12-17 패치 노트가 명시한 상한이다.',
    tiers: [[280, 1_478_400]] },
];

const MADE_BY = `// ⚠️ 손으로 고치지 말 것 — scripts/gen-mob-derived.mts가 MONSTER_EXP에서 찍어낸다.
//    산출 규칙과 검증 내역은 그 스크립트 머리말에 있다.`;

function write(file: string, body: string) {
  fs.writeFileSync(path.join(process.cwd(), 'data', file), body, 'utf8');
}

write('vipSauna.ts', `// 잠수맵(사우나/리조트) 캐릭터 레벨별 1시간 경험치
//
${MADE_BY}
//
// ⚠️ 예전에는 VIP 사우나(× 91,200)와 MVP 리조트(× 201,400)가 따로였다.
//    9/17 패치로 리조트가 사우나의 53/24배가 됐고, 2026-12-17 패치로 사우나도
//    리조트와 같은 값이 되어 둘을 하나로 합쳤다. 화면에는 '사우나/리조트'로 나온다.

export const DIVE_MAP_EXP: Record<number, number> = {
${block(mob => mob * 201400, 22)}
};
`);

write('desertSnow.ts', `// 사막의 함박눈(잠수맵) 캐릭터 레벨별 1시간 경험치
// '사막에 눈이 내리면' 이벤트 한정(2026-12-17 ~ 2027-02-17) — 종료 후 이 파일과
// 메뉴 항목을 함께 지운다(지울 목록은 data/contentMenu.ts 참고).
//
${MADE_BY}

export const DESERT_SNOW_EXP: Record<number, number> = {
${block(mob => mob * 3900, 20)}
};
`);

write('superExpCoupon.ts', `// 상급 EXP 교환권 캐릭터 레벨별 1장당 경험치
//
${MADE_BY}
//
// ⚠️ 예전에는 Lv.291~299가 Lv.290 값으로 고정돼 있었다(상한). 2026-12-17 확장으로
//    상한이 풀려 전 구간이 같은 식을 따른다 — Lv.291 실측 1,090,578,000으로 확인.
//
// ⚠️ 퍼스널 EXP 교환권(동렙몹 경험치 × 480)은 퍼스널 버닝 이벤트(~2026-11-18) 한정이라
//    종료와 함께 PERSONAL_EXP_COUPON 표를 지웠다. 다시 나오면 커밋 이력에서 되살린다.

export const SUPER_EXP_COUPON: Record<number, number> = {
${block(mob => Math.ceil(mob * 225 / 1000) * 1000, 17)}
};
`);

for (const farm of FARMS) {
  const lines: string[] = [];
  for (let start = farm.from; start <= LAST; start += 5) {
    const cells: string[] = [];
    for (let lv = start; lv < start + 5 && lv <= LAST; lv++) {
      // 상한 위로는 상한 레벨의 몹·배수를 그대로 쓴다
      const at = Math.min(lv, farm.cap);
      const mob = MONSTER_EXP[at];
      if (mob == null) continue;
      const [, mult] = farm.tiers.filter(([s]) => s <= at).pop()!;
      cells.push(`${lv}: ${mob * mult},`.padEnd(21));
    }
    if (cells.length) lines.push('  ' + cells.join(' ').trimEnd());
  }
  const capNote = `// Lv.${farm.cap} 위로는 값이 전부 같다 — ${farm.capWhy}`;
  write(farm.file, `// ${farm.label} 캐릭터 레벨별 경험치 (레벨 ${farm.from} 이상만 가능)
//
${MADE_BY}
//
${capNote}

export const ${farm.name}: Record<number, number> = {
${lines.join('\n')}
};
`);
}

const n = LAST - MIN_LEVEL + 1 - missing.length;
console.log(`생성 완료 — vipSauna.ts · desertSnow.ts · superExpCoupon.ts (각 ${n}개 레벨, Lv.${MIN_LEVEL}~${LAST})`);
for (const f of FARMS) console.log(`             ${f.file} — Lv.${f.from}~${LAST} (상한 Lv.${f.cap})`);
const per5 = (lv: number, m: number) => Math.ceil(mobExpFor(lv)! * m / 720).toLocaleString('ko-KR');
for (const lv of [MIN_LEVEL, 291, 303, MOB_EXP_CAP_LEVEL, LAST]) {
  if (mobExpFor(lv) == null) continue;
  const coupon = (Math.ceil(mobExpFor(lv)! * 225 / 1000) * 1000).toLocaleString('ko-KR');
  console.log(`  Lv.${lv}  5초당 사우나 ${per5(lv, 201400)} · 함박눈 ${per5(lv, 3900)} / 교환권 1장 ${coupon}`);
}
