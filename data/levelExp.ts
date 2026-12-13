// 레벨 범위(MIN_LEVEL · MAX_LEVEL · LEVELS)는 data/levelRange.ts에 있다 — 아래 REQUIRED가 비면
// 이 파일이 throw 하는데, 그래도 범위는 읽을 수 있어야 scripts/verify-levels.mts가 돈다.
// 앱 코드는 전부 '@/data/levelExp'에서 가져오므로 그대로 다시 내보낸다.
import { MIN_LEVEL, MAX_LEVEL, LEVELS } from './levelRange';
export { MIN_LEVEL, MAX_LEVEL, LEVELS };

// 레벨별 필요 경험치, 전 구간 대비 증가율, 누적 경험치, 비율
export interface LevelExpData {
  required: number;
  increase: number;
  cumulative: number;
  ratio: number;
}

// ─── 손으로 관리하는 값 ───────────────────────────────────────────────────────
//
// REQUIRED(레벨별 필요 경험치) 하나만 채우면 increase · cumulative · ratio는
// buildLevelExp()가 만든다. 예전엔 네 열을 전부 손으로 적어서 레벨 하나당 숫자 4개,
// 40레벨이면 160개를 맞춰야 했고 만렙이 늘 때마다 ratio를 전부 다시 계산해야 했다.
//
// 유도 규칙 (기존 표로 검증함 — 아래 주석 참고)
//   increase[n]   = required[n] / required[n-1] - 1      (소수 둘째 자리 반올림)
//   cumulative[n] = cumulative[n-1] + required[n]
//   ratio[n]      = cumulative[n] / cumulative[MAX_LEVEL-1]
//
// ⚠️ 높은 레벨에서 required·cumulative가 Number.MAX_SAFE_INTEGER(약 9007조)를 넘는다.
//    cumulative는 ratio(0~1 실수)를 만드는 중간값일 뿐이라 끝자리 오차가 결과에 영향이 없고,
//    required는 Num 컴포넌트가 '조' 단위로 줄여 보여주므로 툴팁 전체 숫자의 끝 1~2자리만
//    어긋난다. BigInt로 올리는 건 과해서 number로 둔다.

/** MIN_LEVEL 바로 아래(259) 값 — increase[260] · cumulative[260]의 시드로만 쓴다.
 *  기존 표의 increase[260] = 2, cumulative[260] = 10_882_478_434_008에서 역산했다. */
const REQUIRED_BELOW_MIN = 577_306_661_354;
const CUMULATIVE_BELOW_MIN = 9_150_558_449_946;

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
  296: 957_443_445_750_765, 297: 1_053_187_790_325_840, 298: 1_158_506_569_358_420, 299: 1_737_759_854_037_630,
};

// ─── 유도 ─────────────────────────────────────────────────────────────────────

function buildLevelExp(): Record<number, LevelExpData> {
  const out: Record<number, LevelExpData> = {};
  let prevRequired = REQUIRED_BELOW_MIN;
  let cumulative = CUMULATIVE_BELOW_MIN;

  // 만렙을 올릴 때 REQUIRED 채우는 걸 빠뜨리면 빈 표가 조용히 나가므로 여기서 막는다.
  // 하나씩 알리면 고치고 다시 돌리길 반복해야 해서 빠진 레벨을 모아 한 번에 알린다.
  const missing = LEVELS.filter(lv => REQUIRED[lv] == null);
  if (missing.length > 0) {
    throw new Error(
      `data/levelExp.ts: REQUIRED에 ${missing.length}개 레벨이 없습니다 — ${missing.join(', ')}`,
    );
  }

  for (let lv = MIN_LEVEL; lv < MAX_LEVEL; lv++) {
    const required = REQUIRED[lv];
    cumulative += required;
    // 기존 표가 증가율을 0.01 · 0.1 · 1.22처럼 소수 둘째 자리로 적어 두었다
    const increase = Math.round((required / prevRequired - 1) * 100) / 100;
    out[lv] = { required, increase, cumulative, ratio: 0 };
    prevRequired = required;
  }

  // ratio는 만렙 직전 레벨의 누적을 1로 두는 정규화 값 — 만렙이 바뀌면 전부 따라 바뀐다
  const total = out[MAX_LEVEL - 1].cumulative;
  for (const lv of LEVELS) out[lv].ratio = out[lv].cumulative / total;

  // 최대 레벨 — 그 위가 없다는 표시. finalPct = 0을 보장한다
  out[MAX_LEVEL] = { required: Number.MAX_SAFE_INTEGER, increase: 0, cumulative: 0, ratio: 0 };
  return out;
}

export const LEVEL_EXP: Record<number, LevelExpData> = buildLevelExp();
