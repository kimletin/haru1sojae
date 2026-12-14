import type { MobGroup } from '@/types';
export type { MobGroup };

export interface HuntingGround {
  name: string;
  mobs: MobGroup[];
  boosterLevel?: number; // 혼합 레벨 맵에서 부스터 몹 경험치 기준 레벨
}

export interface HuntingRegion {
  name: string;
  grounds: HuntingGround[];
}

function m(level: number, count: number): MobGroup {
  return { level, count };
}

/** 좁은 칸에서 쓰는 짧은 지역 이름 — 적힌 지역만 줄이고 나머지는 원래 이름 그대로.
 *  정보 수정 창의 아이콘 타일처럼 글자가 한 줄에 들어가야 하는 자리에서 쓴다.
 *  ⚠️ 계산·저장 키는 원래 이름이다 — 화면 글자만 바꾼다. */
const REGION_SHORT_LABEL: Readonly<Record<string, string>> = {
  '울티마 폴리스': '울티마',
};
export function regionShortLabel(name: string): string {
  return REGION_SHORT_LABEL[name] ?? name;
}

/** 지역에 들어갈 수 있는 최소 레벨 — 지역 안 몹 레벨 중 가장 낮은 값 */
export function regionMinLevel(region: HuntingRegion): number {
  return Math.min(...region.grounds.flatMap(g => g.mobs.map(mob => mob.level)));
}

/** 'Lv.295-299' — 지역 안 몹 레벨의 최소~최대.
 *  정보 수정 창과 사냥터 탭이 같이 쓴다. 새 지역을 넣어도 여기서 저절로 나오므로
 *  화면 쪽에 레벨 범위를 손으로 적어 두지 않는다. */
export function regionLevelRange(region: HuntingRegion): string {
  const levels = region.grounds.flatMap(g => g.mobs.map(mob => mob.level));
  return `Lv.${Math.min(...levels)}-${Math.max(...levels)}`;
}

export const HUNTING_REGIONS: HuntingRegion[] = [
  {
    name: '세르니움',
    grounds: [
      { name: '해변 암석 지대 1',           mobs: [m(260,34)] },
      { name: '해변 암석 지대 2',           mobs: [m(260,34)] },
      { name: '해변 암석 지대 3',           mobs: [m(260,38)] },
      { name: '해변 암석 지대 4',           mobs: [m(260,38)] },
      { name: '세르니움 서쪽 성벽 1',       mobs: [m(260,34)] },
      { name: '세르니움 서쪽 성벽 2',       mobs: [m(260,34)] },
      { name: '세르니움 서쪽 성벽 3',       mobs: [m(260,39)] },
      { name: '세르니움 동쪽 성벽 1',       mobs: [m(261,34)] },
      { name: '세르니움 동쪽 성벽 2',       mobs: [m(261,34)] },
      { name: '세르니움 동쪽 성벽 3',       mobs: [m(261,38)] },
      { name: '왕립 도서관 제1구역',         mobs: [m(261,34)] },
      { name: '왕립 도서관 제2구역',         mobs: [m(261,33)] },
      { name: '왕립 도서관 제3구역',         mobs: [m(261,38)] },
      { name: '왕립 도서관 제4구역',         mobs: [m(261,34)] },
      { name: '왕립 도서관 제5구역',         mobs: [m(261,34)] },
      { name: '왕립 도서관 제6구역',         mobs: [m(261,38)] },
      { name: '격전의 서쪽 성벽 1',         mobs: [m(262,34)] },
      { name: '격전의 서쪽 성벽 2',         mobs: [m(262,34)] },
      { name: '격전의 서쪽 성벽 3',         mobs: [m(262,38)] },
      { name: '격전의 서쪽 성벽 4',         mobs: [m(262,38)] },
      { name: '격전의 동쪽 성벽 1',         mobs: [m(263,34)] },
      { name: '격전의 동쪽 성벽 2',         mobs: [m(263,34)] },
      { name: '격전의 동쪽 성벽 3',         mobs: [m(263,39)] },
      { name: '격전의 동쪽 성벽 4',         mobs: [m(263,34)] },
      { name: '격전의 동쪽 성벽 5',         mobs: [m(263,34)] },
      { name: '격전의 동쪽 성벽 6',         mobs: [m(263,38)] },
      { name: '불타는 왕립 도서관 제1구역', mobs: [m(264,34)] },
      { name: '불타는 왕립 도서관 제2구역', mobs: [m(264,34)] },
      { name: '불타는 왕립 도서관 제3구역', mobs: [m(264,39)] },
      { name: '불타는 왕립 도서관 제4구역', mobs: [m(264,34)] },
      { name: '불타는 왕립 도서관 제5구역', mobs: [m(264,34)] },
      { name: '불타는 왕립 도서관 제6구역', mobs: [m(264,39)] },
    ],
  },
  {
    name: '아르크스',
    grounds: [
      { name: '무법자들이 지배하는 황야 1',    mobs: [m(265,34)] },
      { name: '무법자들이 지배하는 황야 2',    mobs: [m(265,34)] },
      { name: '무법자들이 지배하는 황야 3',    mobs: [m(265,38)] },
      { name: '무법자들이 지배하는 황야 4',    mobs: [m(265,39)] },
      { name: '낭만이 저무는 자동차 극장 1',   mobs: [m(266,34)] },
      { name: '낭만이 저무는 자동차 극장 2',   mobs: [m(266,34)] },
      { name: '낭만이 저무는 자동차 극장 3',   mobs: [m(266,39)] },
      { name: '낭만이 저무는 자동차 극장 4',   mobs: [m(267,34)] },
      { name: '낭만이 저무는 자동차 극장 5',   mobs: [m(267,33)] },
      { name: '낭만이 저무는 자동차 극장 6',   mobs: [m(267,34)] },
      { name: '종착지 없는 횡단열차 1',        mobs: [m(268,34)] },
      { name: '종착지 없는 횡단열차 2',        mobs: [m(268,34)] },
      { name: '종착지 없는 횡단열차 3',        mobs: [m(268,38)] },
      { name: '종착지 없는 횡단열차 4',        mobs: [m(269,34)] },
      { name: '종착지 없는 횡단열차 5',        mobs: [m(269,34)] },
      { name: '종착지 없는 횡단열차 6',        mobs: [m(269,38)] },
    ],
  },
  {
    name: '오디움',
    grounds: [
      { name: '성문으로 가는 길 1',   mobs: [m(270,34)] },
      { name: '성문으로 가는 길 2',   mobs: [m(270,34)] },
      { name: '성문으로 가는 길 3',   mobs: [m(270,37)] },
      { name: '성문으로 가는 길 4',   mobs: [m(270,39)] },
      { name: '성문으로 가는 길 5',   mobs: [m(270,39)] },
      { name: '점령당한 골목 1',      mobs: [m(271,34)] },
      { name: '점령당한 골목 2',      mobs: [m(271,34)] },
      { name: '점령당한 골목 3',      mobs: [m(271,39)] },
      { name: '점령당한 골목 4',      mobs: [m(271,39)] },
      { name: '볕 드는 실험실 1',     mobs: [m(272,34)] },
      { name: '볕 드는 실험실 2',     mobs: [m(272,39)] },
      { name: '볕 드는 실험실 3',     mobs: [m(272,39)] },
      { name: '잠긴 문 뒤 실험실 1',  mobs: [m(273,34)] },
      { name: '잠긴 문 뒤 실험실 2',  mobs: [m(273,19), m(274,20)], boosterLevel: 274 },
      { name: '잠긴 문 뒤 실험실 3',  mobs: [m(274,39)] },
      { name: '잠긴 문 뒤 실험실 4',  mobs: [m(274,39)] },
    ],
  },
  {
    name: '도원경',
    grounds: [
      { name: '생기가 돌아오는 봄 1',    mobs: [m(275,34)] },
      { name: '생기가 돌아오는 봄 2',    mobs: [m(275,39)] },
      { name: '생기가 돌아오는 봄 3',    mobs: [m(275,39)] },
      { name: '생기가 돌아오는 봄 4',    mobs: [m(275,39)] },
      { name: '생기가 돌아오는 봄 5',    mobs: [m(275,39)] },
      { name: '빛이 약한 여름 1',        mobs: [m(276,34)] },
      { name: '빛이 약한 여름 2',        mobs: [m(276,39)] },
      { name: '빛이 약한 여름 3',        mobs: [m(276,39)] },
      { name: '빛이 약한 여름 4',        mobs: [m(276,39)] },
      { name: '빛이 약한 여름 5',        mobs: [m(276,39)] },
      { name: '색깔이 옅은 가을 1',      mobs: [m(277,34)] },
      { name: '색깔이 옅은 가을 2',      mobs: [m(277,39)] },
      { name: '색깔이 옅은 가을 3',      mobs: [m(277,39)] },
      { name: '색깔이 옅은 가을 4',      mobs: [m(277,39)] },
      { name: '색깔이 옅은 가을 5',      mobs: [m(277,39)] },
      { name: '참혹한 흔적의 겨울 1',    mobs: [m(278,34)] },
      { name: '참혹한 흔적의 겨울 2',    mobs: [m(278,21), m(279,18)], boosterLevel: 279 },
      { name: '참혹한 흔적의 겨울 3',    mobs: [m(279,39)] },
      { name: '참혹한 흔적의 겨울 4',    mobs: [m(279,39)] },
      { name: '참혹한 흔적의 겨울 5',    mobs: [m(279,39)] },
    ],
  },
  {
    name: '아르테리아',
    grounds: [
      { name: '서쪽 외곽지역',    mobs: [m(280,40)] },
      { name: '북쪽 외곽지역',    mobs: [m(280,36)] },
      { name: '외곽 전투지역 1',  mobs: [m(280,40)] },
      { name: '동쪽 외곽지역',    mobs: [m(281,40)] },
      { name: '남쪽 외곽지역',    mobs: [m(281,36)] },
      { name: '외곽 전투지역 2',  mobs: [m(281,40)] },
      { name: '최하층 통로 1',    mobs: [m(282,36)] },
      { name: '최하층 통로 2',    mobs: [m(282,40)] },
      { name: '최하층 통로 3',    mobs: [m(282,40)] },
      { name: '최하층 통로 4',    mobs: [m(283,36)] },
      { name: '최하층 통로 5',    mobs: [m(283,40)] },
      { name: '최하층 통로 6',    mobs: [m(283,40)] },
      { name: '최상층 통로 1',    mobs: [m(284,36)] },
      { name: '최상층 통로 2',    mobs: [m(284,40)] },
      { name: '최상층 통로 3',    mobs: [m(284,36)] },
      { name: '최상층 통로 4',    mobs: [m(284,40)] },
      { name: '최상층 통로 5',    mobs: [m(284,36)] },
      { name: '최상층 통로 6',    mobs: [m(284,40)] },
      { name: '최상층 통로 7',    mobs: [m(284,40)] },
      { name: '최상층 통로 8',    mobs: [m(284,40)] },
    ],
  },
  {
    name: '카르시온',
    grounds: [
      { name: '거대 산호 군락 1',        mobs: [m(285,36)] },
      { name: '거대 산호 군락 2',        mobs: [m(285,40)] },
      { name: '거대 산호 군락 3',        mobs: [m(286,40)] },
      { name: '잔잔한 해안가 1',         mobs: [m(286,40)] },
      { name: '잔잔한 해안가 2',         mobs: [m(286,40)] },
      { name: '잔잔한 해안가 3',         mobs: [m(286,40)] },
      { name: '휘감기는 숲 1',           mobs: [m(287,36)] },
      { name: '휘감기는 숲 2',           mobs: [m(287,36)] },
      { name: '휘감기는 숲 3',           mobs: [m(288,40)] },
      { name: '어둠이 내리는 나무줄기 1', mobs: [m(288,40)] },
      { name: '어둠이 내리는 나무줄기 2', mobs: [m(288,40)] },
      { name: '어둠이 내리는 나무줄기 3', mobs: [m(288,40)] },
      { name: '숨이 멎어드는 동굴 1',    mobs: [m(289,36)] },
      { name: '숨이 멎어드는 동굴 2',    mobs: [m(289,40)] },
      { name: '숨이 멎어드는 동굴 3',    mobs: [m(289,40)] },
      { name: '숨이 멎어드는 동굴 4',    mobs: [m(289,40)] },
      { name: '가라앉은 유적지 1',       mobs: [m(289,36)] },
      { name: '가라앉은 유적지 2',       mobs: [m(289,40)] },
      { name: '가라앉은 유적지 3',       mobs: [m(289,40)] },
      { name: '가라앉은 유적지 4',       mobs: [m(289,40)] },
    ],
  },
  {
    name: '탈라하트',
    grounds: [
      { name: '재와 침묵의 땅 1',        mobs: [m(290,40)] },
      { name: '재와 침묵의 땅 2',        mobs: [m(290,40)] },
      { name: '재와 침묵의 땅 3',        mobs: [m(290,20), m(291,20)], boosterLevel: 290 },
      { name: '재와 침묵의 땅 4',        mobs: [m(291,40)] },
      { name: '재와 침묵의 땅 5',        mobs: [m(291,40)] },
      { name: '섭리와 운명의 전쟁터 1',  mobs: [m(291,40)] },
      { name: '섭리와 운명의 전쟁터 2',  mobs: [m(291,40)] },
      { name: '섭리와 운명의 전쟁터 3',  mobs: [m(291,40)] },
      { name: '심판과 운명의 전쟁터 1',  mobs: [m(292,40)] },
      { name: '심판과 운명의 전쟁터 2',  mobs: [m(292,40)] },
      { name: '심판과 운명의 전쟁터 3',  mobs: [m(292,40)] },
      { name: '영원과 운명의 전쟁터 1',  mobs: [m(293,40)] },
      { name: '영원과 운명의 전쟁터 2',  mobs: [m(293,40)] },
      { name: '영원과 운명의 전쟁터 3',  mobs: [m(293,40)] },
      { name: '밤의 길 1',              mobs: [m(294,40)] },
      { name: '밤의 길 2',              mobs: [m(294,40)] },
      { name: '밤의 길 3',              mobs: [m(294,40)] },
      { name: '밤의 길 4',              mobs: [m(294,40)] },
      { name: '환영의 길 1',             mobs: [m(294,40)] },
      { name: '환영의 길 2',             mobs: [m(294,40)] },
      { name: '환영의 길 3',             mobs: [m(294,40)] },
      { name: '환영의 길 4',             mobs: [m(294,40)] },
    ],
  },
  {
    name: '기어드락',
    grounds: [
      { name: '지하 1층',        mobs: [m(295,40)] },
      { name: '지하 2층 1구역',  mobs: [m(295,40)] },
      { name: '지하 2층 2구역',  mobs: [m(295,40)] },
      { name: '지하 3층 1구역',  mobs: [m(296,40)] },
      { name: '지하 3층 2구역',  mobs: [m(296,40)] },
      { name: '지하 4층',        mobs: [m(296,40)] },
      { name: '로봇 창고 1',     mobs: [m(297,40)] },
      { name: '로봇 창고 2',     mobs: [m(297,40)] },
      { name: '로봇 창고 3',     mobs: [m(297,40)] },
      { name: '로봇 창고 4',     mobs: [m(297,40)] },
      { name: '로봇 창고 5',     mobs: [m(298,40)] },
      { name: '로봇 창고 6',     mobs: [m(298,40)] },
      { name: '로봇 창고 7',     mobs: [m(298,40)] },
      { name: '로봇 창고 8',     mobs: [m(298,40)] },
      { name: '고브의 작업실 1', mobs: [m(299,40)] },
      { name: '고브의 작업실 2', mobs: [m(299,40)] },
      { name: '고브의 작업실 3', mobs: [m(299,40)] },
      { name: '고브의 작업실 4', mobs: [m(299,40)] },
      { name: '고브의 작업실 5', mobs: [m(299,40)] },
      { name: '고브의 작업실 6', mobs: [m(299,40)] },
      { name: '고브의 작업실 7', mobs: [m(299,40)] },
      { name: '고브의 작업실 8', mobs: [m(299,40)] },
    ],
  },
  {
    name: '울티마 폴리스',
    grounds: [
      { name: '오리엔스 뒤안길 1',                  mobs: [m(300,40)] },
      { name: '오리엔스 뒤안길 2',                  mobs: [m(300,40)] },
      { name: '오리엔스 뒤안길 3',                  mobs: [m(300,40)] },
      { name: '오리엔스 중심가 1',                  mobs: [m(300,40)] },
      { name: '오리엔스 중심가 2',                  mobs: [m(300,40)] },
      { name: '오리엔스 중심가 3',                  mobs: [m(300,40)] },
      { name: '칼리고 나루터 1',                   mobs: [m(301,40)] },
      { name: '칼리고 나루터 2',                   mobs: [m(301,40)] },
      { name: '칼리고 나루터 3',                   mobs: [m(301,40)] },
      { name: '칼리고 상점가 1',                   mobs: [m(302,40)] },
      { name: '칼리고 상점가 2',                   mobs: [m(302,40)] },
      { name: '칼리고 상점가 3',                   mobs: [m(302,40)] },
      { name: '비아노스 하부 궤도 1',                mobs: [m(303,40)] },
      { name: '비아노스 하부 궤도 2',                mobs: [m(303,40)] },
      { name: '비아노스 하부 궤도 3',                mobs: [m(303,40)] },
      { name: '비아노스 상부 궤도 1',                mobs: [m(303,40)] },
      { name: '비아노스 상부 궤도 2',                mobs: [m(303,40)] },
      { name: '비아노스 상부 궤도 3',                mobs: [m(303,40)] },
      { name: '생명의 탑 중층 1',                  mobs: [m(304,40)] },
      { name: '생명의 탑 중층 2',                  mobs: [m(304,40)] },
      { name: '생명의 탑 중층 3',                  mobs: [m(304,40)] },
      { name: '생명의 탑 중층 4',                  mobs: [m(304,40)] },
      { name: '생명의 탑 중층 5',                  mobs: [m(304,40)] },
      { name: '생명의 탑 중층 6',                  mobs: [m(304,40)] },
    ],
  },
];

export function getDefaultHunting(charLevel: number): { region: string; ground: HuntingGround } {
  // 캐릭터 레벨 이하의 몹이 있는 가장 높은 지역의 첫 번째 사냥터
  let best = HUNTING_REGIONS[0];
  for (const region of HUNTING_REGIONS) {
    const minMobLevel = Math.min(...region.grounds[0].mobs.map(g => g.level));
    if (minMobLevel <= charLevel) best = region;
  }
  return { region: best.name, ground: best.grounds[0] };
}
