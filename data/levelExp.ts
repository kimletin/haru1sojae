// 레벨 범위(MIN_LEVEL · MAX_LEVEL · LEVELS)는 data/levelRange.ts에 있다 — 아래 REQUIRED가 비면
// 이 파일이 throw 하는데, 그래도 범위는 읽을 수 있어야 scripts/verify-levels.mts가 돈다.
// 앱 코드는 전부 '@/data/levelExp'에서 가져오므로 그대로 다시 내보낸다.
import { MIN_LEVEL, MAX_LEVEL } from './levelRange';
export { MIN_LEVEL, MAX_LEVEL };

// 레벨별 필요 경험치와 전 구간 대비 증가율
export interface LevelExpData {
  required: number;
  increase: number;
}

// ─── 손으로 관리하는 값 ───────────────────────────────────────────────────────
//
// REQUIRED(레벨별 필요 경험치) 하나만 채우면 increase는 buildLevelExp()가 만든다.
// 예전엔 네 열(required · increase · cumulative · ratio)을 전부 손으로 적어서 레벨 하나당
// 숫자 4개를 맞춰야 했다. cumulative와 ratio(누적 비율)는 화면에서 뺐으므로 아예 없앴다.
//
// 유도 규칙 (기존 표로 검증함)
//   increase[n] = required[n] / required[n-1] - 1      (소수 둘째 자리 반올림)
//
// ⚠️ 높은 레벨에서 required가 Number.MAX_SAFE_INTEGER(약 9007조)를 넘는다. Num 컴포넌트가
//    '조' 단위로 줄여 보여주므로 툴팁 전체 숫자의 끝 1~2자리만 어긋난다. BigInt로 올리는 건
//    과해서 number로 둔다.

/** MIN_LEVEL 바로 아래(259)의 필요 경험치 — increase[260]의 시드로만 쓴다.
 *  기존 표의 increase[260] = 2에서 역산했다. */
const REQUIRED_BELOW_MIN = 577_306_661_354;

/** 레벨별 필요 경험치 (MIN_LEVEL ~ MAX_LEVEL-1). 새 레벨은 여기만 추가한다. */
const REQUIRED: Record<number, number> = {
  260: 1_731_919_984_062,   261: 1_749_239_183_902,   262: 1_766_731_575_741,   263: 1_784_398_891_498,
  264: 1_802_242_880_412,   265: 2_342_915_744_535,   266: 2_366_344_901_980,   267: 2_390_008_350_999,
  268: 2_413_908_434_508,   269: 2_438_047_518_853,   270: 5_412_465_491_853,   271: 5_466_590_146_771,
  272: 5_521_256_048_238,   273: 5_576_468_608_720,   274: 5_632_233_294_807,   275: 11_377_111_255_510,
  276: 12_514_822_381_061,  277: 13_766_304_619_167,  278: 15_142_935_081_083,  279: 16_657_228_589_191,
  280: 33_647_601_750_165,  281: 37_012_361_925_181,  282: 40_713_598_117_699,  283: 44_784_957_929_468,
  284: 49_263_453_722_414,  285: 99_512_176_519_276,  286: 109_463_394_171_203, 287: 120_409_733_588_323,
  288: 132_450_706_947_155, 289: 145_695_777_641_870, 290: 294_305_470_836_577, 291: 323_736_017_920_234,
  292: 356_109_619_712_257, 293: 391_720_581_683_482, 294: 430_892_639_851_830, 295: 870_403_132_500_696,
  296: 957_443_445_750_765, 297: 1_053_187_790_325_840, 298: 1_158_506_569_358_420,
  // 2026-12-17 만렙 확장 — 299의 +50% 점프가 사라져 298 x 1.10으로 내려갔고(-26.7%),
  // 300에서 x1.25 점프 뒤 x1.02씩 오른다. 303 이후는 수치를 받는 대로 이어 붙인다.
  299: 1_274_357_226_294_267, 300: 1_592_946_532_867_833, 301: 1_624_805_463_525_189,
  302: 1_657_301_572_795_692,
};

// ─── 유도 ─────────────────────────────────────────────────────────────────────

/** REQUIRED가 실제로 덮는 레벨 — MIN_LEVEL부터 구멍 없이 이어지는 구간의 끝.
 *  만렙(MAX_LEVEL)보다 낮을 수 있다. 만렙이 먼저 오르고 수치가 나중에 들어오기 때문이다. */
function dataMaxLevel(): number {
  let lv = MIN_LEVEL;
  while (lv < MAX_LEVEL && REQUIRED[lv] != null) lv++;
  if (lv === MIN_LEVEL) throw new Error(`data/levelExp.ts: REQUIRED가 Lv.${MIN_LEVEL}부터 비어 있습니다`);
  // 중간에 구멍이 나면 그 위 수치는 쓸 수 없다(누적·증가율이 어긋난다) — 바로 알린다
  const holes = Object.keys(REQUIRED).map(Number).filter(n => n > lv);
  if (holes.length > 0) {
    throw new Error(
      `data/levelExp.ts: REQUIRED에 Lv.${lv}이 비어 있는데 그 위(${holes.slice(0, 5).join(', ')}…)가 채워져 있습니다. ` +
      `레벨은 ${MIN_LEVEL}부터 구멍 없이 채워야 합니다.`,
    );
  }
  return lv;
}

/** 표에 행이 생기는 레벨 목록. **수치가 있는 레벨까지만** 만든다.
 *  ⚠️ 만렙(MAX_LEVEL)까지 기계적으로 만들지 않는 이유 — 수치가 없는 레벨은 각 표가
 *     `data[lv] ?? 0`으로 받아 경험치 0인 행으로 찍힌다. 그래서 행 자체를 만들지 않는다.
 *     컨텐츠별 표는 여기에 더해 자기 데이터가 있는 레벨만 남긴다(ExpContentsTab 참고). */
export const LEVELS: number[] =
  Array.from({ length: dataMaxLevel() - MIN_LEVEL }, (_, i) => i + MIN_LEVEL);

function buildLevelExp(): Record<number, LevelExpData> {
  const out: Record<number, LevelExpData> = {};
  let prevRequired = REQUIRED_BELOW_MIN;

  for (const lv of LEVELS) {
    const required = REQUIRED[lv];
    // 기존 표가 증가율을 0.01 · 0.1 · 1.22처럼 소수 둘째 자리로 적어 두었다
    out[lv] = { required, increase: Math.round((required / prevRequired - 1) * 100) / 100 };
    prevRequired = required;
  }

  // 만렙 — 그 위가 없다는 표시. finalPct = 0을 보장한다
  out[MAX_LEVEL] = { required: Number.MAX_SAFE_INTEGER, increase: 0 };
  return out;
}

export const LEVEL_EXP: Record<number, LevelExpData> = buildLevelExp();
