// 서비스가 다루는 레벨 범위. LEVEL_EXP와 떼어 둔 이유는 아래 ⚠️ 참고.
//
// 앱 코드는 이 파일을 직접 쓰지 않는다 — data/levelExp.ts가 그대로 다시 내보내므로
// '@/data/levelExp'에서 가져오면 된다.

/** 서비스가 다루는 레벨 구간의 하한. 이 아래는 효율·경험치 정보를 제공하지 않는다. */
export const MIN_LEVEL = 260;

/** 만렙. LEVEL_EXP[MAX_LEVEL]은 required를 MAX_SAFE_INTEGER로 둬 "그 위가 없음"을 나타낸다. */
export const MAX_LEVEL = 300;

/** 표에 행이 생기는 레벨 목록(만렙 직전까지). 레벨 입력·목표 레벨 검증도 이 범위를 쓴다. */
export const LEVELS: number[] =
  Array.from({ length: MAX_LEVEL - MIN_LEVEL }, (_, i) => i + MIN_LEVEL);

// ⚠️ 위 두 상수는 **서비스 전체의 레벨 범위**에만 쓴다.
//    메카베리 280처럼 컨텐츠별 사용 가능 레벨은 각 컨텐츠에 하드코딩한 그대로 둔다.
//
// ⚠️ 왜 levelExp.ts가 아니라 여기 있나
//    levelExp.ts는 REQUIRED에 레벨이 비면 모듈을 읽는 순간 throw 한다(빈 표 배포 방지).
//    그래서 만렙을 올리고 수치를 채우기 전에는 그 파일에서 아무것도 가져올 수 없다.
//    scripts/verify-levels.mts가 "뭐가 비었나"를 알려면 범위는 알아야 하므로 여기로 뺐다.
