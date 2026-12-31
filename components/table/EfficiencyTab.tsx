'use client';

import { InputValues } from '@/types';
import { getBase30MinExp, getBase30DayExp, mepoToMeso, getEpicDungeonStage01Exp, getEpicDungeonStage01Price, getEpicDungeonStage12Exp, getEpicDungeonStage12Price, getVipSaunaExp, getVipSaunaPrice, getChallengersPassExp, getChallengersPassPrice, getGoldrichBankExp, getMonsterParkExp, getVipEfficiency, getMasterLabelPlusExp, getMasterLabelPlusPrice, getLimitTrainingExp, getLimitTrainingPrice, canLimitTrain, isDailyTrainingApplied, isTraining30Shown, LIMIT_TRAINING_MIN_LEVEL, getDoping30Tiers, getJungpenPrice, getJungpenMesoName, JUNGPEN_MEPO_NAME } from '@/lib/calculator';
import Num from '@/components/ui/Num';
import TooltipWrapper from '@/components/ui/TooltipWrapper';
import { getMonsterParkZone } from '@/data/monsterPark';

function expPer100M(efficiency: number): React.ReactNode {
  return (
    <div className="text-center">
      <div className="text-orange-200">1억 메소 당 경험치</div>
      <div className="font-semibold">{Math.round(efficiency * 1e8).toLocaleString('ko-KR')}</div>
    </div>
  );
}

interface TableRow {
  name: string;
  exp: number;
  priceMeso: number;
  efficiency: number;
  ratio: number;
  isEvent?: boolean;
  /** 캐릭터 레벨이 모자라 아직 못 쓰는 항목. 흐리게 + 전 열을 '-'로 표시한다. */
  locked?: boolean;
  /** 주 평균 한계 수련이 반영된 항목 — 행 배경을 옅은 초록으로 칠한다 */
  training?: boolean;
  /** 이름 옆 '?' 설명. 계산 기준이 다른 항목에만 단다. */
  tip?: string;
}

// 표 제목 우측의 '?' — 계산 기준 툴팁. 제목과 같은 줄에 인라인으로 두고 한글 제목의 시각 중심에 맞춰 1px 올린다
function HelpMark({ children }: { children: React.ReactNode }) {
  return (
    <TooltipWrapper tipClassName="text-left max-w-[260px]" tip={children}>
      <span className="relative -top-px inline-flex items-center justify-center w-4 h-4 rounded-full border border-gray-500 dark:border-zinc-400 text-gray-600 dark:text-zinc-300 text-[10px] font-bold leading-none cursor-help">?</span>
    </TooltipWrapper>
  );
}

// 툴팁 문구 (정보 센터 도움말에서 옮겨 온 계산 기준)
const TIP_TITLE = 'text-orange-200 font-semibold mb-0.5';
const BM_TIP = (
  <>
    <div className={TIP_TITLE}>에픽 던전 세라자르 주화</div>
    <div className="text-gray-200 mb-1.5">보너스 보상의 <span className="text-orange-300">세라자르 주화 4개</span>가 반영되어, 주화 가치만큼 비용에서 차감해 계산해요.</div>
    <div className={TIP_TITLE}>마스터라벨 성장 플러스</div>
    <div className="text-gray-200">입력한 마라벨 비용은 마스터라벨 <span className="text-orange-300">190일</span>·성장 플러스 <span className="text-orange-300">90일</span>의 기간 차이를 반영해 <span className="text-orange-300">90/190(약 47%)</span>만 가격에 합산돼요.</div>
  </>
);
const EVENT_BM_TIP = (
  <>
    <div className={TIP_TITLE}>챌린저스 EXP 패스</div>
    <div className="text-gray-200 mb-1.5"><span className="text-orange-300">현재 레벨</span> 기준이기 때문에 패스 이용 중 레벨업 시 효율이 달라질 수 있어요.</div>
    <div className={TIP_TITLE}>골드리치의 저금통</div>
    <div className="text-gray-200">플라잉 골드 머니가 나올 확률 1%를 반영한 <span className="text-orange-300">기댓값</span>으로 계산해요.</div>
  </>
);
function EffTable({ title, rows, color = 'green', headerExtra, parkBonuses }: {
  title: string; rows: TableRow[]; color?: 'green' | 'blue' | 'orange'; headerExtra?: React.ReactNode;
  /** 몬파 행 끝에 붙이는 보약 아이콘 목록 */
  parkBonuses?: ParkBonus[] | null;
}) {
  const header: Record<string, string> = {
    green:  'bg-orange-200 dark:bg-orange-900/50 border-orange-200 dark:border-orange-800',
    blue:   'bg-orange-200 dark:bg-orange-900/50 border-orange-200 dark:border-orange-800',
    orange: 'bg-orange-200 dark:bg-orange-900/50 border-orange-200 dark:border-orange-800',
  };
  const titleColor: Record<string, string> = {
    green:  'text-gray-800 dark:text-zinc-100',
    blue:   'text-gray-800 dark:text-zinc-100',
    orange: 'text-gray-800 dark:text-zinc-100',
  };
  return (
    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden">
      {/* headerExtra('?' 툴팁)는 제목 바로 오른쪽에 인라인으로 — absolute + translate로 띄우면
          그 요소가 fixed 자손(툴팁)의 기준이 되어 툴팁이 엉뚱한 곳에 그려진다 */}
      <div className={'px-4 py-2.5 border-b ' + header[color]}>
        <h3 className={'text-sm font-semibold text-center flex items-center justify-center gap-1 ' + titleColor[color]}>
          {title}
          {headerExtra}
        </h3>
      </div>
      <table className="table-fixed w-full text-[12px] lg:text-sm border-collapse">
        <colgroup>
          <col style={{width:'37%'}} />
          <col style={{width:'22%'}} />
          <col style={{width:'21%'}} />
          <col style={{width:'20%'}} />
        </colgroup>
        <thead>
          <tr className="bg-gray-100 dark:bg-zinc-800 border-b border-gray-200 dark:border-zinc-600">
            <th className="text-center px-2 py-1.5 text-gray-600 dark:text-zinc-400 font-bold whitespace-nowrap">항목</th>
            <th className="text-center px-2 py-1.5 text-gray-600 dark:text-zinc-400 font-bold whitespace-nowrap">경험치</th>
            <th className="text-center px-2 py-1.5 text-gray-600 dark:text-zinc-400 font-bold whitespace-nowrap">가격(메소)</th>
            <th className="text-center px-2 py-1.5 text-gray-600 dark:text-zinc-400 font-bold whitespace-nowrap">가성비</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const locked = !!row.locked;
            // 한계 수련이 반영된 항목만 옅은 초록 배경. 신규 항목은 배경 없이 이름 옆 New 태그로만 알린다(2026-12-31)
            // 다크 hover는 !(important) — globals.css의 '.dark tr:hover'(회색)가 더 세서 초록이 덮였다
            const rowCls = row.training
              ? 'bg-emerald-100/70 dark:bg-emerald-900/45 hover:bg-emerald-100 dark:hover:bg-emerald-900/60! border-emerald-200/70 dark:border-emerald-800/60'
              : row.isEvent
              ? 'bg-orange-50 dark:bg-orange-900/20 hover:bg-orange-100 dark:hover:bg-orange-900/30 border-orange-100 dark:border-orange-900/40'
              : 'border-gray-50 hover:bg-gray-50 dark:hover:bg-gray-700';
            return (
            <tr key={i} style={{ height: 36 }} className={'border-b transition-colors ' + rowCls + (locked ? ' opacity-40' : '')}>
              <td className="px-2 py-1.5 text-center text-gray-700 dark:text-zinc-300">
                <span className="inline-flex items-center justify-center gap-0.5 flex-wrap">
                  <ItemName name={row.name} parkBonuses={parkBonuses} />
                  {row.tip && <HelpMark>{row.tip}</HelpMark>}
                  {row.isEvent && <span className="text-xs font-medium bg-amber-400 text-white px-1.5 py-0.5 rounded-full">E</span>}
                </span>
              </td>
              <td className="px-2 py-1.5 text-center text-gray-700 dark:text-zinc-300 whitespace-nowrap">{locked ? '-' : <Num n={row.exp} />}</td>
              <td className="px-2 py-1.5 text-center text-gray-700 dark:text-zinc-300 whitespace-nowrap">
                {locked || row.priceMeso <= 0 ? '-' : <Num n={row.priceMeso} />}
              </td>
              <td className="px-2 py-1.5 text-center font-semibold text-orange-500 whitespace-nowrap">
                {!locked && row.ratio > 0 ? (
                  <TooltipWrapper tip={expPer100M(row.efficiency)}>
                    <span className="cursor-default">{(row.ratio * 100).toFixed(1) + '%'}</span>
                  </TooltipWrapper>
                ) : '-'}
              </td>
            </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

import type { MobGroup } from '@/types';
import ItemName, { type ParkBonus } from '@/components/ui/ItemName';

interface Props {
  inputs: InputValues;
  onChange: (key: keyof InputValues, value: number | string | boolean | MobGroup[]) => void;
  monsterParkBonus?: number;
  /** 몬파 행 끝 보약 아이콘용 (CharMeta.monsterParkBonuses) */
  parkBonuses?: ParkBonus[] | null;
  /** 챌린저스 월드 캐릭터인가 — 아니면 챌린저스 EXP 패스 행을 흐리게 '-'로 둔다(살 수 없다) */
  challengersWorld?: boolean;
}

export default function EfficiencyTab({ inputs, monsterParkBonus = 0, parkBonuses, challengersWorld = true }: Props) {
  const vipEff = getVipEfficiency(inputs);
  const base30 = getBase30MinExp(inputs);
  const base30d = getBase30DayExp(inputs);

  const effRow = (exp: number, price: number) => ({
    exp,
    priceMeso: price,
    efficiency: price > 0 ? exp / price : 0,
    ratio: vipEff > 0 && price > 0 ? (exp / price) / vipEff : 0,
  });

  // 상위 티어는 상황에 따라 '상위 단일' 또는 '하위→상위 마진'으로 표시된다 (calculator.tierRow 주석 참고)
  const tiers = getDoping30Tiers(inputs, base30);

  const doping30 = (base: number, t: ReturnType<typeof getDoping30Tiers>): TableRow[] => [
    { name: '추가경험치 50%', ...effRow(base * 0.5, inputs.price50) },
    { name: t.exp70.name,   ...effRow(t.exp70.exp,   t.exp70.priceMeso) },
    { name: '3배 쿠폰',                  ...effRow(base * 2,   inputs.price3x) },
    { name: t.coupon4.name, ...effRow(t.coupon4.exp, t.coupon4.priceMeso) },
    { name: '소경축비', ...effRow(base * 0.1, inputs.priceSmallBooster) },
    { name: t.booster.name, ...effRow(t.booster.exp, t.booster.priceMeso) },
  ];
  // 한계 수련을 쓸 수 있으면 원래 6줄 아래에 '수련을 켜고 쓴' 초록 줄 6개를 몰아서 붙인다(이름은 그대로).
  // 토글로 켜고 끄던 것을 늘 보이게 바꿨다(2026-12-31) — 주 평균 한계 수련 횟수와는 상관없다
  const base30T = getBase30MinExp(inputs, true);
  const trained30 = isTraining30Shown(inputs) ? doping30(base30T, getDoping30Tiers(inputs, base30T)) : [];
  const doping30Rows: TableRow[] = doping30(base30, tiers)
    .concat(trained30.map(r => ({ ...r, training: true })));

  const trained = isDailyTrainingApplied(inputs);
  const doping30dRows: TableRow[] = ([
    { name: '부티크 사냥 칭호',          ...effRow(base30d * 1,    inputs.priceHunterTitle) },
    { name: '혈맹의 반지(메소)', ...effRow(base30d * 0.1, inputs.priceBloodRingMeso) },
    { name: '혈맹의 반지(메포)', ...effRow(base30d * 0.1,  mepoToMeso(5900,  inputs.mesoMarketRate)) },
    { name: '경험치 부스트링(메소)', ...effRow(base30d * 0.15, inputs.priceBoostringMeso) },
    { name: '경험치 부스트링(메포)', ...effRow(base30d * 0.15, mepoToMeso(29900, inputs.mesoMarketRate)) },
    { name: getJungpenMesoName(inputs),     ...effRow(base30d * 0.3,  getJungpenPrice(inputs)) },
    { name: JUNGPEN_MEPO_NAME,              ...effRow(base30d * 0.3,  mepoToMeso(49900, inputs.mesoMarketRate)) },
  ] as TableRow[]).map(r => ({ ...r, training: trained }));

  const epicName = inputs.epicDungeonZone;
  const parkZone = getMonsterParkZone(inputs.charLevel); // 고르지 않고 레벨로 정한다
  const parkPrice = mepoToMeso(600, inputs.mesoMarketRate);
  const vipExp   = getVipSaunaExp(inputs.charLevel);

  // 30일 도핑 카드를 없애고 경험치 BM 맨 위로 합쳤다(2026-12-31). 성장 플러스는 같은 기간 도핑 계산이라 정펜 바로 아래에 둔다
  const bmRows: TableRow[] = [
    ...doping30dRows,
    { name: '마스터라벨 성장 플러스',    ...effRow(getMasterLabelPlusExp(inputs), getMasterLabelPlusPrice(inputs)), training: trained && inputs.masterLabelCount > 0 },
    { name: epicName + ' 0→1단계', ...effRow(getEpicDungeonStage01Exp(inputs.epicDungeonZone, inputs.charLevel), getEpicDungeonStage01Price(inputs.epicDungeonZone, inputs.mesoMarketRate)) },
    { name: epicName + ' 1→2단계', ...effRow(getEpicDungeonStage12Exp(inputs.epicDungeonZone, inputs.charLevel), getEpicDungeonStage12Price(inputs.epicDungeonZone, inputs.mesoMarketRate)) },
    { name: '몬스터파크(' + parkZone + ') 평일·토',   ...effRow(getMonsterParkExp(parkZone, '평일·토', monsterParkBonus), parkPrice) },
    { name: '몬스터파크(' + parkZone + ') 일요일', ...effRow(getMonsterParkExp(parkZone, '일요일', monsterParkBonus), parkPrice) },
    { name: '몬스터파크(' + parkZone + ') 썬데이', ...effRow(getMonsterParkExp(parkZone, '썬데이', monsterParkBonus), parkPrice) },
    // 쓸 수 있을 때만 단계를 붙인다 — Lv.290 미만이거나 수련 지역 밖이면 값이 '-'라,
    // 단계를 적어 두면 그 단계가 안 먹는 것처럼 보인다
    { name: canLimitTrain(inputs) ? `한계 수련 ${inputs.limitTrainingStage}단계` : '한계 수련',
      ...effRow(getLimitTrainingExp(inputs), getLimitTrainingPrice(inputs.mesoMarketRate)), locked: inputs.charLevel < LIMIT_TRAINING_MIN_LEVEL },
  ];

  // 한시 판매 상품 — 상시 BM과 섞여 있으면 "지금 사둘까"와 "늘 쓰는 것"의 판단이 뒤엉켜 표를 나눈다
  // (2026-11-18 판매 종료: 프리미엄/프라임 모멘텀 패스 · 수상한 돋보기 · 탐정예티의 수상한 돋보기)
  const eventBmRows: TableRow[] = [
    { name: 'VIP 사우나',            ...effRow(vipExp, getVipSaunaPrice(inputs.mesoMarketRate)) },
    // 여러 번에 걸쳐 쓰는 상품이라 '지금 레벨' 스냅숏이 흔들린다 — 구성품이 전부 캐릭터 레벨로
    // 값이 정해지고, 특히 블루베리는 Lv.270에서 몹 경험치가 오르는 만큼 1장당 경험치가 1.12배로 뛴다.
    // 쓰는 중 레벨이 오르면 실제 획득량은 여기 적힌 값보다 커진다(최소값인 셈).
    { name: '챌린저스 EXP 패스',      ...effRow(getChallengersPassExp(inputs), getChallengersPassPrice(inputs.waterBottleRate)), locked: !challengersWorld },
    { name: '골드리치의 저금통',      ...effRow(getGoldrichBankExp(inputs), inputs.priceGoldrichBank) },
  ];

  return (
    <div className="space-y-4 w-full lg:w-[560px]">
      {/* 각 표 제목 우측 '?' — 계산 기준 설명. 정보 센터 도움말에 있던 항목들을 여기로 옮겼다 */}
      <EffTable title="경험치 도핑" rows={doping30Rows} color="green" />

      <EffTable title="경험치 BM" rows={bmRows} color="orange" parkBonuses={parkBonuses} headerExtra={<HelpMark>{BM_TIP}</HelpMark>} />

      <EffTable title="이벤트 BM" rows={eventBmRows} color="orange" headerExtra={<HelpMark>{EVENT_BM_TIP}</HelpMark>} />
    </div>
  );
}
