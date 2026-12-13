// 레벨 테이블 빈칸 검사: 레벨을 키로 쓰는 데이터가 서비스 범위를 전부 덮는지 본다.
// 실행: npx tsx scripts/verify-levels.mts
//
// ── 왜 필요한가 ──
// 표를 그리는 쪽이 전부 `data[lv] ?? 0` 꼴이라, 레벨이 비어 있으면 에러도 경고도 없이
// 경험치 0으로 찍힌다. 만렙을 올리고 어느 한 테이블의 수치를 빠뜨리면 그대로 배포된다.
// (LEVEL_EXP만은 data/levelExp.ts가 직접 throw 하므로 여기 오기 전에 빌드가 멈춘다.)
//
// 만렙을 올릴 때는 MAX_LEVEL을 먼저 바꾸고 이 스크립트를 돌려서, 채워야 할 목록을 받아 쓴다.
// 범위는 levelRange에서 직접 가져온다 — levelExp는 REQUIRED가 비면 읽는 순간 throw 하므로
// 거기서 가져오면 "뭐가 비었나"를 알려주기도 전에 이 스크립트가 죽는다.
import { MIN_LEVEL, MAX_LEVEL } from '../data/levelRange';
import { MONSTER_EXP } from '../data/monsterExp';
import { VIP_SAUNA_EXP, MVP_RESORT_EXP } from '../data/vipSauna';
import { SUPER_EXP_COUPON } from '../data/superExpCoupon';
import { BLUEBERRY_EXP } from '../data/blueberry';
import { MEKABERRY_EXP } from '../data/mekaberry';
import { CRIMSON_MEKABERRY_EXP } from '../data/crimsonMekaberry';
import { HAIMOUNTAIN, ANGLER_COMPANY, NIGHTMARE_SANCTUARY, AURUM_REGIS } from '../data/epicDungeon';
import { EPIC_DUNGEON_ZONES } from '../data/epicDungeonZones';
import { getMonsterParkZone } from '../data/monsterPark';

interface Target {
  label: string;
  file: string;
  table: Record<number, unknown>;
  /** 이 테이블이 시작하는 레벨. 컨텐츠별 입장 레벨은 각자 하드코딩한 값을 그대로 쓴다 */
  from: number;
  /** 끝 레벨(포함). 기본은 만렙 직전 */
  to?: number;
}

const EPIC_MIN = Object.fromEntries(EPIC_DUNGEON_ZONES.map(z => [z.zone, z.minLevel]));

// LEVEL_EXP는 throw를 받아내야 해서 따로 — 실패해도 나머지 테이블은 계속 검사한다
let levelExpError: string | null = null;
let LEVEL_EXP: Record<number, unknown> = {};
try {
  LEVEL_EXP = (await import('../data/levelExp')).LEVEL_EXP;
} catch (e) {
  levelExpError = e instanceof Error ? e.message : String(e);
}

const TARGETS: Target[] = [
  { label: 'MONSTER_EXP',           file: 'data/monsterExp.ts',       table: MONSTER_EXP,           from: MIN_LEVEL },
  { label: 'VIP_SAUNA_EXP',         file: 'data/vipSauna.ts',         table: VIP_SAUNA_EXP,         from: MIN_LEVEL },
  { label: 'MVP_RESORT_EXP',        file: 'data/vipSauna.ts',         table: MVP_RESORT_EXP,        from: MIN_LEVEL },
  { label: 'SUPER_EXP_COUPON',      file: 'data/superExpCoupon.ts',   table: SUPER_EXP_COUPON,      from: MIN_LEVEL },
  { label: 'BLUEBERRY_EXP',         file: 'data/blueberry.ts',        table: BLUEBERRY_EXP,         from: MIN_LEVEL },
  // 메카베리 계열은 280부터 — 컨텐츠 입장 레벨이라 서비스 범위와 별개다
  { label: 'MEKABERRY_EXP',         file: 'data/mekaberry.ts',        table: MEKABERRY_EXP,         from: 280 },
  { label: 'CRIMSON_MEKABERRY_EXP', file: 'data/crimsonMekaberry.ts', table: CRIMSON_MEKABERRY_EXP, from: 280 },
  // 에픽 던전은 생성물이다 — 비면 수치가 아니라 scripts/gen-epic-dungeon.mts를 다시 돌려야 한다
  { label: 'HAIMOUNTAIN',           file: 'data/epicDungeon.ts (생성물)', table: HAIMOUNTAIN,           from: EPIC_MIN['하이마운틴'] },
  { label: 'ANGLER_COMPANY',        file: 'data/epicDungeon.ts (생성물)', table: ANGLER_COMPANY,        from: EPIC_MIN['앵글러컴퍼니'] },
  { label: 'NIGHTMARE_SANCTUARY',   file: 'data/epicDungeon.ts (생성물)', table: NIGHTMARE_SANCTUARY,   from: EPIC_MIN['악몽선경'] },
  { label: 'AURUM_REGIS',           file: 'data/epicDungeon.ts (생성물)', table: AURUM_REGIS,           from: EPIC_MIN['아우룸 레기스'] },
];

/** 연속된 레벨을 '300~349'처럼 묶어 읽기 쉽게 */
function ranges(levels: number[]): string {
  if (levels.length === 0) return '';
  const out: string[] = [];
  let start = levels[0], prev = levels[0];
  for (const lv of levels.slice(1)) {
    if (lv === prev + 1) { prev = lv; continue; }
    out.push(start === prev ? `${start}` : `${start}~${prev}`);
    start = prev = lv;
  }
  out.push(start === prev ? `${start}` : `${start}~${prev}`);
  return out.join(', ');
}

console.log(`서비스 레벨 범위: ${MIN_LEVEL} ~ ${MAX_LEVEL} (만렙 ${MAX_LEVEL})\n`);

let missingTotal = 0;
if (levelExpError) {
  missingTotal++;
  console.log(`  ✗ ${'LEVEL_EXP'.padEnd(23)} ${`${MIN_LEVEL}~${MAX_LEVEL}`.padEnd(9)} ${levelExpError.replace('data/levelExp.ts: ', '')}`);
  console.log(`      → data/levelExp.ts`);
} else {
  const gaps: number[] = [];
  for (let lv = MIN_LEVEL; lv <= MAX_LEVEL; lv++) if (LEVEL_EXP[lv] == null) gaps.push(lv);
  if (gaps.length === 0) console.log(`  ✓ ${'LEVEL_EXP'.padEnd(23)} ${`${MIN_LEVEL}~${MAX_LEVEL}`.padEnd(9)} 전부 있음`);
  else { missingTotal += gaps.length; console.log(`  ✗ ${'LEVEL_EXP'.padEnd(23)} ${gaps.length}개 없음: ${ranges(gaps)}`); }
}

for (const t of TARGETS) {
  const to = t.to ?? MAX_LEVEL - 1;
  const missing: number[] = [];
  for (let lv = t.from; lv <= to; lv++) if (t.table[lv] == null) missing.push(lv);

  const span = `${t.from}~${to}`.padEnd(9);
  if (missing.length === 0) {
    console.log(`  ✓ ${t.label.padEnd(23)} ${span} 전부 있음`);
  } else {
    missingTotal += missing.length;
    console.log(`  ✗ ${t.label.padEnd(23)} ${span} ${missing.length}개 없음: ${ranges(missing)}`);
    console.log(`      → ${t.file}`);
  }
}

// 몬스터파크는 레벨 → 구역 사다리라 테이블이 아니다. 최상위 구역이 만렙까지 덮는지만 본다.
const topZone = getMonsterParkZone(MAX_LEVEL - 1);
console.log(`\n  · 몬스터파크 Lv.${MAX_LEVEL - 1} 구역 = ${topZone}`);
console.log(`    (MONSTER_PARK_ZONES에서 파생 — 새 구역이 생기면 그 배열에만 추가하면 된다)`);

if (missingTotal > 0) {
  console.log(`\n빈 레벨 ${missingTotal}개. 채우기 전에는 만렙을 올리지 말 것 — 표에 경험치 0으로 찍힌다.`);
  process.exit(1);
}
console.log(`\n빈 레벨 없음.`);
