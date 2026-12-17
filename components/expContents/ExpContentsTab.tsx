'use client';

import CardHeader from '@/components/ui/CardHeader';
import { assetSlug } from '@/lib/assetSlug';
import SimNumInput from '@/components/expContents/SimNumInput';

import { useEffect, useState } from 'react';
import { DIVE_MAP_EXP } from '@/data/vipSauna';
import { DESERT_SNOW_EXP } from '@/data/desertSnow';
import { MONSTER_PARK_EXP } from '@/data/monsterPark';
import { SUPER_EXP_COUPON } from '@/data/superExpCoupon';
import { GROWTH_POTIONS } from '@/data/growthPotion';
import { MEKABERRY_EXP } from '@/data/mekaberry';
import { CRIMSON_MEKABERRY_EXP } from '@/data/crimsonMekaberry';
import { BLUEBERRY_EXP } from '@/data/blueberry';
import { MENU_ITEMS, CONTENT_KEYS } from '@/data/contentMenu';
import { MONSTER_EXP } from '@/data/monsterExp';
import { boosterExpPerUse, VIP_BOOSTER, FRIGID_PUXILLIAN_CRYSTAL, GOLDRICH_BANK, type BoosterItem } from '@/data/boosterItems';
import { boosterMultFromPct } from '@/lib/calculator';
import type { SundayType, ComboBlock } from '@/types';
import Num from '@/components/ui/Num';
import TooltipWrapper from '@/components/ui/TooltipWrapper';
import { pctNoSign, canShowPct, type ExpTableProps } from '@/components/expContents/shared';
import SubTabs from '@/components/expContents/SubTabs';
import { SingleTable } from '@/components/expContents/SingleTable';
import EpicDungeonSection from '@/components/expContents/EpicDungeonSection';
import TreasureHunterSection from '@/components/expContents/TreasureHunterSection';
import VipSaunaSimulator from '@/components/expContents/VipSaunaSimulator';
import ExpCouponSimulator from '@/components/expContents/ExpCouponSimulator';
import MekaberrySimulator from '@/components/expContents/MekaberrySimulator';
import BlueberrySimulator from '@/components/expContents/BlueberrySimulator';
import MonsterParkSimulator from '@/components/expContents/MonsterParkSimulator';
import BoosterSimulator from '@/components/expContents/BoosterSimulator';
import RareMobButtons from '@/components/expContents/RareMobButtons';
import ComboSimulator from '@/components/expContents/ComboSimulator';
// LEVELS는 만렙 직전까지 전부 온다. 컨텐츠 수치가 아직 없는 레벨은 value를 null로 넘겨
// 표가 '-'로 그리게 한다 — 0으로 넘기면 "경험치 0인 컨텐츠"라는 없는 정보가 된다.
import { LEVELS } from '@/data/levelExp';



// ─── Constants ────────────────────────────────────────────────────────────────

// 메뉴 정의는 data/contentMenu.ts — 서버의 주소 검증(page.tsx)도 같은 목록을 읽어야 해서 분리했다.
// CONTENT_KEYS는 기존 import 경로를 깨지 않도록 여기서도 다시 내보낸다.
export { CONTENT_KEYS } from '@/data/contentMenu';


interface Props {
  charLevel: number;
  monsterLevel: number;
  monsterParkBonus: number;
  monsterParkZone: string;   // 캐릭터 정보에서 고른 지역 — 표의 '나' 표시 기준
  epicDungeonBonus?: number;
  treasureBonus?: number;
  todayExpRate?: number | null;
  slotKey?: number;
  hasCharacter?: boolean;
  /** 부스터가 받는 보너스 합(%) — 추가 경험치 + 룬 + 버닝(getBoosterBonusPct).
   *  표 아래 입력칸의 시작값이고, 거기서 고쳐 쓸 수 있다. */
  boosterBonus?: number;
  /** 선택된 메뉴 키(/cont/<키>). 없거나 모르는 키면 첫 메뉴 */
  selected?: string | null;
  onSelect: (key: string) => void;
  /** 종합 계산에 쌓아 둔 노드 — 캐릭터 슬롯의 입력값에 저장된다 */
  comboBlocks: ComboBlock[];
  onComboBlocksChange: (blocks: ComboBlock[]) => void;
  /** 종합 계산기의 버닝 BEYOND MAX 켜짐 여부 — 노드와 같이 슬롯의 입력값에 저장된다 */
  comboBeyond: boolean;
  onComboBeyondChange: (beyond: boolean) => void;
}

const SUNDAY_MULT: Record<SundayType, number> = { '평일·토': 1, '일요일': 1.5, '썬데이': 4 };

/** 메뉴 하나가 여러 종류를 품을 때 상단 선택 버튼이 쓰는 모양.
 *  name = 표 제목(정식 명칭) / label = 버튼 표기(좁은 칸에서 줄바꿈되지 않게 축약 가능) */
interface SubChoice {
  name: string;
  label: string;
  icon: string;
  data: Record<number, number>;
  /** 이벤트 한정이면 기간('M/D-M/D') — 상단 탭에 EVENT 휘장이 붙는다 */
  eventPeriod?: string;
}

// 잠수맵 — 2026-12-17 패치로 사우나가 리조트와 같은 값이 되어 하나로 합쳤다(data/vipSauna.ts 참고).
// '사막의 함박눈'은 1시간 경험치 하나로 끝나는 계산이 잠수맵과 똑같아서 같은 표·시뮬레이터를 쓴다 —
// 그래서 이벤트 메뉴를 따로 두지 않고 여기 탭으로 넣는다.
//
// '사막에 눈이 내리면' 이벤트 한정(2026-12-17 ~ 2027-02-17) — 종료 후 지울 것:
//   이 함박눈 줄 · data/desertSnow.ts · scripts/gen-mob-derived.mts의 함박눈 블록 ·
//   data/assetSlugs.ts의 '사막의 함박눈' · 아이콘 DesertSnow.png
//   (부스터 쪽 혹한의 폭실리언 결정은 BOOSTER_TABS 주석 참고)
const DIVE_FACILITIES: SubChoice[] = [
  { name: '사막의 함박눈', label: '사막의 함박눈', icon: '사막의 함박눈', data: DESERT_SNOW_EXP, eventPeriod: '12/17-2/17' },
  { name: 'VIP 사우나/MVP 리조트', label: 'VIP 사우나/MVP 리조트', icon: 'MVP 리조트', data: DIVE_MAP_EXP },
];

// 부스터 메뉴의 상단 탭 — 사냥터 몹 배수형 아이템(data/boosterItems.ts).
// 행이 캐릭터 레벨이 아니라 몬스터 레벨이라 잠수맵 계열과 표 기준이 다르다.
//
// 이벤트 한정 둘은 기간이 끝나면 이 줄과 data/boosterItems.ts의 상수만 지우면 된다
// (혹한의 폭실리언 결정 ~2027-02-17 · 골드리치의 저금통 ~2027-01-20).
const BOOSTER_TABS: BoosterItem[] = [FRIGID_PUXILLIAN_CRYSTAL, GOLDRICH_BANK, VIP_BOOSTER];

// 이벤트 탭을 품은 메뉴 — 좌측 메뉴 버튼에도 EVENT 휘장을 단다.
// 위 배열에서 끌어오므로 기간이 끝나 탭을 지우면 휘장도 알아서 사라진다.
const EVENT_MENU_KEYS: ReadonlySet<string> = new Set([
  ...(BOOSTER_TABS.some(b => b.eventPeriod) ? ['booster'] : []),
  ...(DIVE_FACILITIES.some(f => f.eventPeriod) ? ['divemap'] : []),
]);

// EXP 교환권 메뉴의 상단 탭 — 지금은 상급 하나뿐. 다른 메뉴와 모양을 맞추려고 한 칸이라도 둔다
// (퍼스널 EXP 교환권은 퍼스널 버닝 이벤트 종료(2026-11-18)와 함께 제거했다)
const COUPON_TABS: Pick<SubChoice, 'name' | 'label' | 'icon'>[] = [
  { name: '상급 EXP 교환권', label: '상급 EXP 교환권', icon: '상급 EXP 교환권' },
];

// 농장 입장권 — 탭 표기는 정식 명칭 그대로(모바일 2열 그리드 한 칸에 들어간다).
// minLevel = 표에 나오는 최소 레벨, sim = 시뮬레이터 종류(메카베리 계열은 계산식을 공유).
const FARMS: (SubChoice & { minLevel: number; sim: 'blue' | 'meka' })[] = [
  { name: '블루베리 농장',        label: '블루베리 농장', icon: '블루베리 농장',        data: BLUEBERRY_EXP,         minLevel: 260, sim: 'blue' },
  { name: '메카베리 농장',        label: '메카베리 농장', icon: '메카베리 농장',        data: MEKABERRY_EXP,         minLevel: 280, sim: 'meka' },
  { name: '크림슨 메카베리 농장', label: '크림슨 메카베리 농장', icon: '크림슨 메카베리 농장', data: CRIMSON_MEKABERRY_EXP, minLevel: 280, sim: 'meka' },
];

export default function ExpContentsTab({
  charLevel, monsterLevel, monsterParkBonus, monsterParkZone, epicDungeonBonus = 0, treasureBonus = 0, todayExpRate, slotKey, hasCharacter = true, boosterBonus = 0,
  selected: selectedKey, onSelect, comboBlocks, onComboBlocksChange, comboBeyond, onComboBeyondChange,
}: Props) {
  // 레벨로 유추하지 않고 사용자가 고른 지역을 그대로 쓴다(효율표와 같은 기준)
  const myParkZone = monsterParkZone;

  // 선택 메뉴는 주소(/cont/<키>)가 정한다 — 키가 없으면(/cont) 좌측 메뉴 + 선택 안내만 보여준다
  const isHub = !selectedKey || !CONTENT_KEYS.includes(selectedKey);
  const selected = isHub ? MENU_ITEMS[0].key : selectedKey;

  // 부스터 탭 — 사냥터 몹 배수형이라 표 기준이 몬스터 레벨이다
  const [boosterTab, setBoosterTab] = useState(BOOSTER_TABS[0].name);
  const booster: BoosterItem | null =
    selected === 'booster' ? (BOOSTER_TABS.find(b => b.name === boosterTab) ?? BOOSTER_TABS[0]) : null;

  // 잠수맵 — 사우나/리조트와 사막의 함박눈이 같은 모양이라 표·시뮬레이터를 공유한다
  const [diveTab, setDiveTab] = useState(DIVE_FACILITIES[0].name);
  const isDiveLike = selected === 'divemap';
  const dive = DIVE_FACILITIES.find(f => f.name === diveTab) ?? DIVE_FACILITIES[0];

  // 교환권 표·시뮬레이터 — 지금은 EXP 교환권 메뉴의 상급 하나뿐이지만, 상단 탭이 다시 늘어날 수
  // 있어 분기 모양을 그대로 둔다(퍼스널 교환권 탭이 있던 자리)
  const coupon =
    selected === 'expcoupon' ? { name: '상급 EXP 교환권', data: SUPER_EXP_COUPON }
    : null;

  // 성장의 비약 — 비약마다 탭. 표를 아직 못 채운 비약은 growth.table이 null이다
  const [growthTab, setGrowthTab] = useState(GROWTH_POTIONS[0].name);
  const growth = selected === 'growth' ? (GROWTH_POTIONS.find(g => g.name === growthTab) ?? GROWTH_POTIONS[0]) : null;

  // 농장 선택 (블루베리 / 메카베리 / 크림슨 메카베리)
  const [farmType, setFarmType] = useState(FARMS[0].name);
  const farm = FARMS.find(f => f.name === farmType) ?? FARMS[0];

  // 부스터 표의 추가 경험치 — 캐릭터의 보너스 합(추가 경험치 + 룬 + 버닝)으로 시작하고,
  // 표 아래에서 고쳐 볼 수 있다(에픽 던전과 같은 방식). 셋 다 덧셈이라 합계 하나로 충분하다.
  const [boosterBonusInput, setBoosterBonusInput] = useState(boosterBonus > 0 ? String(boosterBonus) : '');
  useEffect(() => {
    setBoosterBonusInput(boosterBonus > 0 ? String(boosterBonus) : '');
  }, [boosterBonus, boosterTab]);
  const boosterMult = boosterMultFromPct(parseFloat(boosterBonusInput) || 0);
  // 상위 몹(플라잉 골드 머니) 경험치로 볼지 — 경험치표만 바뀐다(시뮬레이터는 자기 버튼이 따로 있다)
  const [boosterRare, setBoosterRare] = useState(false);

  // 몬스터파크 보약 체크박스
  const [parkBonusInput, setParkBonusInput] = useState(monsterParkBonus > 0 ? String(monsterParkBonus) : '');

  // 몬스터파크 썬데이메이플
  const [sundayType, setSundayType] = useState<SundayType>('평일·토');

  useEffect(() => {
    setParkBonusInput(monsterParkBonus > 0 ? String(monsterParkBonus) : '');
  }, [monsterParkBonus, slotKey]);

  const commonRowProps = {
    badgeColor: 'bg-orange-500 dark:bg-orange-700',
    textColor: 'text-orange-600',
    rowBg: 'bg-orange-50 dark:bg-orange-900/40',
  };

  // 메뉴 하나가 여러 종류를 품는 콘텐츠 — 표/시뮬레이터 위에 상단 선택 버튼을 띄운다
  const subChoices: { items: Pick<SubChoice, 'name' | 'label' | 'icon' | 'eventPeriod'>[]; current: string; set: (name: string) => void } | null =
    selected === 'booster'    ? { items: BOOSTER_TABS,     current: boosterTab, set: setBoosterTab }
    : isDiveLike                ? { items: DIVE_FACILITIES, current: diveTab,    set: setDiveTab }
    : selected === 'expcoupon'  ? { items: COUPON_TABS,     current: COUPON_TABS[0].name, set: () => {} }
    : selected === 'growth'     ? { items: [...GROWTH_POTIONS], current: growthTab,   set: setGrowthTab }
    : selected === 'farm'       ? { items: FARMS,           current: farmType,     set: setFarmType }
    : null;

  const isEpic = selected === 'epicdungeon';
  // 종합 계산 — 표가 없고 시뮬레이터 하나만 쓴다(에픽 던전처럼 통째로 자리를 가져간다)
  const isCombo = selected === 'calc';
  const newLayout = selected === 'farm' || isDiveLike || coupon != null || booster != null || growth != null;
  // 배수형 아이템 표의 행 — 몹이 있는 레벨까지만. 트레져 헌터와 같은 이유로 '-' 행을 두지 않는다
  // (없는 몬스터의 행이 생긴다). MONSTER_EXP를 채우면 행이 따라온다.
  const boosterLevels = LEVELS.filter(lv => MONSTER_EXP[lv] != null);
  // 메카베리 계열(일반/크림슨)은 시뮬레이터 계산식을 공유한다
  const isMekaberryLike = selected === 'farm' && farm.sim === 'meka';

  // newLayout 4종 경험치표 props (인라인 + 모달 공용)
  const splitProps: ExpTableProps | null =
    // 배수형은 행이 몬스터 레벨이라 '나' 표시가 사냥터 몹 레벨이고, %의 분모는 캐릭터 레벨이다
    // (경험치를 받는 쪽은 캐릭터 — 트레져 헌터 표와 같은 이유)
    booster ? { title: booster.name, valueLabel: '1개 당 경험치', headerColor: 'bg-orange-200 dark:bg-orange-900/50 border-orange-200 dark:border-orange-800', titleColor: 'text-gray-800 dark:text-zinc-100', levelLabel: '몬스터 레벨', showPct: canShowPct(hasCharacter, charLevel), pctLevel: charLevel, rows: boosterLevels.map(lv => ({ level: lv, value: boosterExpPerUse(booster, MONSTER_EXP[lv], boosterRare) * (booster.takesExpBonus ? boosterMult : 1), isMe: lv === monsterLevel, ...commonRowProps })),
        // '순경험치 N배'인 이벤트 아이템은 추가 경험치를 안 받아 칸을 숨긴다(takesExpBonus)
        footer: booster.takesExpBonus ? (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-gray-500 dark:text-zinc-400">추가 경험치</span>
            <SimNumInput value={boosterBonusInput} onChange={setBoosterBonusInput} unit="%" pad="4" width="w-16" height="h-[22px]" max={99999} />
          </div>
        ) : booster.rare ? (
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500 dark:text-zinc-400">소환 몬스터</span>
            <RareMobButtons chance={booster.rare.chance} rare={boosterRare} onChange={setBoosterRare}
              buttonClass={on => `text-xs px-2 py-0.5 rounded border cursor-pointer transition-colors ${on ? 'bg-orange-500 border-orange-500 text-white' : 'border-gray-300 dark:border-zinc-600 text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-700'}`} />
          </div>
        ) : undefined }
    : isDiveLike ? { title: dive.name, valueLabel: '1시간 당 경험치', headerColor: 'bg-orange-200 dark:bg-orange-900/50 border-orange-200 dark:border-orange-800', titleColor: 'text-gray-800 dark:text-zinc-100', levelLabel: '레벨', rows: LEVELS.map(lv => ({ level: lv, value: dive.data[lv] ?? null, isMe: hasCharacter && lv === charLevel, ...commonRowProps })) }
    : coupon ? { title: coupon.name, valueLabel: '1000개 당 경험치', headerColor: 'bg-orange-200 dark:bg-orange-900/50 border-orange-200 dark:border-orange-800', titleColor: 'text-gray-800 dark:text-zinc-100', levelLabel: '레벨', rows: LEVELS.map(lv => ({ level: lv, value: coupon.data[lv] != null ? coupon.data[lv] * 1000 : null, isMe: hasCharacter && lv === charLevel, ...commonRowProps })) }
    : growth?.table ? { title: growth.name, valueLabel: '1개 당 경험치', headerColor: 'bg-orange-200 dark:bg-orange-900/50 border-orange-200 dark:border-orange-800', titleColor: 'text-gray-800 dark:text-zinc-100', levelLabel: '레벨', rows: LEVELS.map(lv => ({ level: lv, value: growth.table![lv] ?? null, isMe: hasCharacter && lv === charLevel, ...commonRowProps })) }
    : selected === 'farm' ? { title: farm.name, headerColor: 'bg-orange-200 dark:bg-orange-900/50 border-orange-200 dark:border-orange-800', titleColor: 'text-gray-800 dark:text-zinc-100', levelLabel: '레벨', rows: LEVELS.filter(lv => lv >= farm.minLevel).map(lv => ({ level: lv, value: farm.data[lv] ?? null, isMe: hasCharacter && lv === charLevel, ...commonRowProps })) }
    : null;

  // 블루베리/메카베리/크림슨 메카베리 농장 팁 콜아웃 (경험치표 위에 표시)
  const tipCalloutClass = 'rounded-xl border border-orange-200 dark:border-orange-900/50 border-l-4 border-l-orange-500 bg-orange-50 dark:bg-orange-900/20 px-3 py-2.5 text-[11px] lg:text-[12px] leading-relaxed shrink-0';
  const tipIcon = <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>;
  const berryTip = selected !== 'farm' ? null :
    farm.name === '블루베리 농장' ? (
      <div className={tipCalloutClass}>
        <div className="flex items-center gap-1 mb-1 font-bold text-orange-600 dark:text-orange-400">{tipIcon}블루베리 농장 팁</div>
        <ul className="space-y-0.5 text-gray-600 dark:text-zinc-300">
          <li>Lv.260–284 = 동렙몹 <span className="font-semibold">712,800마리</span></li>
          <li>Lv.285 이상 = 284레벨과 동일</li>
        </ul>
      </div>
    ) : farm.name === '메카베리 농장' ? (
      <div className={tipCalloutClass}>
        <div className="flex items-center gap-1 mb-1 font-bold text-orange-600 dark:text-orange-400">{tipIcon}메카베리 농장 팁</div>
        <ul className="space-y-0.5 text-gray-600 dark:text-zinc-300">
          <li>Lv.280–284 = 동렙몹 <span className="font-semibold">950,400마리</span></li>
          <li>Lv.285–289 = 동렙몹 <span className="font-semibold">1,267,200마리</span> <span className="text-orange-500 dark:text-orange-400">(전 구간 대비 33.3% ↑)</span></li>
          <li>Lv.290–299 = 동렙몹 <span className="font-semibold">1,372,800마리</span> <span className="text-orange-500 dark:text-orange-400">(전 구간 대비 8.3% ↑)</span></li>
        </ul>
        <p className="mt-1.5 text-gray-700 dark:text-zinc-200">레벨이 높을수록 가중치가 <span className="font-bold text-orange-600 dark:text-orange-400">상승</span>하므로, 메카베리 입장권은 가급적 <span className="font-bold text-orange-600 dark:text-orange-400">높은 레벨</span>에서 사용을 추천합니다.</p>
      </div>
    ) : farm.name === '크림슨 메카베리 농장' ? (
      <div className={tipCalloutClass}>
        <div className="flex items-center gap-1 mb-1 font-bold text-orange-600 dark:text-orange-400">{tipIcon}크림슨 메카베리 농장 팁</div>
        <ul className="space-y-0.5 text-gray-600 dark:text-zinc-300">
          <li>Lv.280–299 = 동렙몹 <span className="font-semibold">1,478,400마리</span> <span className="text-orange-500 dark:text-orange-400">(전 구간 동일)</span></li>
        </ul>
        <p className="mt-1.5 text-gray-700 dark:text-zinc-200">메카베리 농장과 달리 <span className="font-bold text-orange-600 dark:text-orange-400">모든 레벨 구간의 가중치가 동일</span>하므로, 레벨과 관계없이 언제 사용해도 획득 경험치 비율이 같습니다.</p>
      </div>
    ) : null;

  // 좌측 메뉴 버튼
  const renderMenuButton = (item: typeof MENU_ITEMS[number], active: boolean) => {
    // 메뉴 자체가 이벤트 한정이거나(MENU_ITEMS의 event), 이벤트 탭을 품고 있으면 휘장을 단다
    const isEvent = item.event || EVENT_MENU_KEYS.has(item.key);
    return (
    <button
      key={item.key}
      onClick={() => onSelect(item.key)}
      className={
        'relative h-[72px] lg:h-auto lg:aspect-square rounded-lg shadow-sm text-xs font-medium transition-colors cursor-pointer flex flex-col items-center justify-center gap-1 text-center border ' +
        (active
          ? 'bg-orange-500 text-white '
          : 'bg-white dark:bg-zinc-800 text-gray-600 dark:text-zinc-300 hover:bg-orange-50 dark:hover:bg-zinc-700 ') +
        // 이벤트 메뉴는 노란 테두리, 실험적인(BETA) 메뉴는 연보라 테두리로 표시
        (isEvent
          ? 'border-yellow-400'
          : item.beta
            ? 'border-violet-300 dark:border-violet-400'
            : active ? 'border-orange-500' : 'border-gray-200 dark:border-zinc-600')
      }
    >
      {/* 이벤트 메뉴 휘장 — 버튼 좌상단 모서리에 걸쳐 붙인다 */}
      {isEvent && (
        <span className="absolute -top-1.5 -left-1.5 px-1.5 py-px rounded-md bg-orange-600 text-white text-[10px] font-bold leading-tight shadow-sm ring-2 ring-white dark:ring-zinc-900 pointer-events-none">
          EVENT
        </span>
      )}
      {/* 실험적인 기능 휘장 — EVENT 휘장과 같은 자리·모양, 색만 보라 */}
      {item.beta && !isEvent && (
        <span className="absolute -top-1.5 -left-1.5 px-1.5 py-px rounded-md bg-violet-600 text-white text-[10px] font-bold leading-tight shadow-sm ring-2 ring-white dark:ring-zinc-900 pointer-events-none">
          BETA
        </span>
      )}
      <img src={`/icons/${assetSlug(item.icon)}.png`} alt="" className="w-8 h-8 shrink-0 object-contain" />
      {/* label에 \n이 있으면 그대로 줄을 나눈다 */}
      <span className="whitespace-pre-line leading-tight">
        {item.label}
        {/* 이벤트 기간 — 라벨 아래 작은 글씨 */}
        {item.period && (
          <span className={'block text-[10px] font-normal leading-tight ' + (active ? 'text-white/80' : 'text-gray-400 dark:text-zinc-400')}>
            {item.period}
          </span>
        )}
      </span>
    </button>
    );
  };

  return (
    <div className="flex flex-col lg:flex-row gap-4 lg:items-stretch">
      {/* 좌측 메뉴 (모바일/태블릿: 4열 2행 그리드 / lg(905px)~: 세로 90px 정사각형 고정) */}
      <div className="grid grid-cols-4 lg:grid-cols-1 gap-1.5 shrink-0 w-full lg:w-[90px] self-start">
        {MENU_ITEMS.map(item => renderMenuButton(item, !isHub && selected === item.key))}
      </div>

      {/* /cont — 아직 메뉴를 고르지 않았으면 우측에 안내만 띄운다 */}
      {isHub ? (
        // PC: 행 높이(= 좌측 메뉴 높이)로 늘어나 문구가 메뉴 세로 중앙에 온다 / 모바일: 메뉴 아래 높이 12rem 박스
        // (flex-1은 PC에서만 — 모바일 세로 flex에서 flex-basis가 h-48을 덮어써 높이가 안 먹는다)
        <div className="lg:flex-1 min-w-0 h-48 lg:h-auto bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm flex flex-col items-center justify-center gap-2 text-sm text-gray-400 dark:text-zinc-500">
          <img src="/icons/Event.png" alt="" className="w-10 h-10 object-contain" />
          컨텐츠를 선택해 주세요
        </div>
      ) : (
      /* 우측 콘텐츠 영역: 콜아웃(블루베리/메카베리) + 표/시뮬레이터
         상단 선택 버튼 · 농장 팁 콜아웃 · 표/시뮬레이터 사이는 에픽 던전·트레져 헌터와 같은 6px */
      <div className="flex-1 min-w-0 flex flex-col gap-1.5">
        {/* 하위 종류 선택(잠수맵 / EXP 교환권 / 농장) — 표+시뮬레이터 전체 폭을 덮도록 맨 위에 둔다.
            농장 팁 콜아웃보다도 위 — 선택에 따라 팁 내용이 바뀌므로 버튼이 먼저 와야 읽힌다. */}
        {subChoices && (
          <SubTabs
            items={subChoices.items.map(it => ({ key: it.name, label: it.label, icon: it.icon, eventPeriod: it.eventPeriod }))}
            current={subChoices.current}
            onSelect={subChoices.set}
          />
        )}
        {berryTip}
        {/* 표/시뮬레이터 (모바일/태블릿: 세로 스택, 시뮬레이터가 위로 오도록 flex-col-reverse / lg(905px)~: 좌우 배치) */}
        <div className={'flex gap-4 flex-col-reverse items-stretch lg:flex-row lg:items-start ' + (newLayout || selected === 'monsterpark' ? 'lg:flex-row-reverse' : '')}>
        {isCombo ? (
          // 표가 없는 한 장짜리 — PC에서는 노드가 한 줄에 5개 들어가도록 오른쪽 영역 폭을 다 쓴다
          <div className="flex-1 min-w-0">
            <ComboSimulator charLevel={charLevel} hasCharacter={hasCharacter} todayExpRate={todayExpRate} slotKey={slotKey} blocks={comboBlocks} onBlocksChange={onComboBlocksChange} beyond={comboBeyond} onBeyondChange={onComboBeyondChange} epicBonus={epicDungeonBonus} mpBonus={monsterParkBonus} />
          </div>
        ) : isEpic ? (
          <EpicDungeonSection charLevel={charLevel} epicDungeonBonus={epicDungeonBonus} hasCharacter={hasCharacter} />
        ) : (
          <>
            {/* 좌측 카드 */}
            <div className="flex-1 min-w-0 flex flex-col">
              {selected === 'monsterpark' && (
                <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col" style={{maxHeight:'664px'}}>
                  <CardHeader title="몬스터파크" className="shrink-0" />
                  <div className="flex-1 min-h-0 overflow-y-auto">
                    <div>
                      <table className="table-fixed w-full text-[12px] lg:text-sm border-collapse">
                        <colgroup>
                          <col style={{width:'50%'}} />
                          <col style={{width:'50%'}} />
                        </colgroup>
                        <thead className="sticky top-0 z-10">
                          <tr className="bg-gray-100 dark:bg-zinc-800 border-b border-gray-200 dark:border-zinc-600">
                            <th className="text-center px-3 py-2 text-gray-600 dark:text-zinc-400 font-bold">지역</th>
                            <th className="text-center px-3 py-2 text-gray-600 dark:text-zinc-400 font-bold">경험치</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(MONSTER_PARK_EXP).map(([zone, baseExp]) => {
                            const sundayBonus = SUNDAY_MULT[sundayType] - 1;
                            const potionBonus = (parseFloat(parkBonusInput) || 0) / 100;
                            const exp = Math.round(baseExp * (1 + sundayBonus + potionBonus));
                            const isMe = hasCharacter && zone === myParkZone;
                            const subColor = isMe ? 'text-orange-500' : 'text-gray-400 dark:text-zinc-500';
                            return (
                              <tr
                                key={zone}
                                className={'border-b ' + (isMe ? 'bg-orange-50 dark:bg-orange-900/40 font-bold' : 'hover:bg-gray-50 dark:hover:bg-gray-700')}
                              >
                                <td className={'px-3 py-2 text-center ' + (isMe ? 'text-orange-700' : 'text-gray-700 dark:text-zinc-300')}>
                                  {zone}
                                  {isMe && <span className="ml-1.5 text-xs bg-orange-500 dark:bg-orange-700 text-white px-1.5 py-0.5 rounded-full">나</span>}
                                </td>
                                <td className={'px-3 py-2 text-center ' + (isMe ? 'text-orange-700 font-bold' : 'text-gray-700 dark:text-zinc-300')}>
                                  <Num n={exp} />
                                  {canShowPct(hasCharacter, charLevel) && <span className={"text-xs ml-1 " + subColor}>(+{pctNoSign(exp, charLevel)})</span>}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                  <div className="px-4 py-2 flex items-center justify-between border-t border-gray-100 dark:border-zinc-700 shrink-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500 dark:text-zinc-400">요일</span>
                      {([
                        { val: '평일·토', tip: '+0%' },
                        { val: '일요일',  tip: '+50%' },
                        { val: '썬데이',  tip: '+300%' },
                      ] as const).map(({ val, tip }) => (
                        <TooltipWrapper key={val} tip={tip}>
                          <button
                            onClick={() => setSundayType(val)}
                            className={`text-xs px-2 py-0.5 rounded border cursor-pointer transition-colors ${sundayType === val ? 'bg-orange-500 border-orange-500 text-white' : 'border-gray-300 dark:border-zinc-600 text-gray-500 dark:text-zinc-400 hover:bg-gray-100 dark:hover:bg-zinc-700'}`}
                          >
                            {val}
                          </button>
                        </TooltipWrapper>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-gray-500 dark:text-zinc-400">보약</span>
                      <SimNumInput value={parkBonusInput} onChange={setParkBonusInput} unit="%" pad="4" width="w-14" height="h-[22px]" max={200} />
                    </div>
                  </div>
                </div>
              )}

              {newLayout && splitProps && <SingleTable {...splitProps} />}

              {selected === 'treasurehunter' && <TreasureHunterSection charLevel={charLevel} monsterLevel={monsterLevel} treasureBonus={treasureBonus} hasCharacter={hasCharacter} />}

            </div>

            {/* 시뮬레이터 카드 */}
            {selected !== 'treasurehunter' && <div className={newLayout ? 'flex-1 flex flex-col gap-4' : 'flex-1 lg:self-start flex flex-col gap-4'}>
              {booster ? (
                // key = 아이템 → 메뉴·탭을 바꾸면 입력값과 결과가 초기화된다
                <BoosterSimulator key={booster.name} item={booster} charLevel={charLevel} monsterLevel={monsterLevel} hasCharacter={hasCharacter} bonusPct={boosterBonusInput} onBonusPctChange={setBoosterBonusInput} todayExpRate={todayExpRate} slotKey={slotKey} />
              ) : isDiveLike ? (
                // key = 선택한 상단 탭 → 탭을 바꾸면 시뮬레이터 입력값이 초기화된다
                // (같은 컴포넌트를 쓰는 메카베리↔크림슨에서 이전 표로 계산한 결과가 남는 것도 막는다)
                <VipSaunaSimulator key={dive.name} charLevel={charLevel} hasCharacter={hasCharacter} todayExpRate={todayExpRate} slotKey={slotKey} expTable={dive.data} />
              ) : growth ? (
                growth.table
                  ? <ExpCouponSimulator key={growth.key} charLevel={charLevel} hasCharacter={hasCharacter} todayExpRate={todayExpRate} slotKey={slotKey} expTable={growth.table} />
                  : (
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-100 dark:border-zinc-700 shadow-sm overflow-hidden flex flex-col">
                      <CardHeader title="시뮬레이터" className="shrink-0" />
                      <p className="p-4 py-10 text-center text-sm text-gray-400 dark:text-zinc-500">{growth.name}은(는) 아직 수치를 몰라 계산할 수 없어요.</p>
                    </div>
                  )
              ) : coupon ? (
                <ExpCouponSimulator key={coupon.name} charLevel={charLevel} hasCharacter={hasCharacter} todayExpRate={todayExpRate} slotKey={slotKey} expTable={coupon.data} />
              ) : isMekaberryLike ? (
                <MekaberrySimulator key={farm.name} charLevel={charLevel} hasCharacter={hasCharacter} todayExpRate={todayExpRate} slotKey={slotKey} expTable={farm.data} />
              ) : selected === 'farm' ? (
                <BlueberrySimulator key={farm.name} charLevel={charLevel} hasCharacter={hasCharacter} todayExpRate={todayExpRate} slotKey={slotKey} />
              ) : (
                <MonsterParkSimulator charLevel={charLevel} hasCharacter={hasCharacter} todayExpRate={todayExpRate} slotKey={slotKey} monsterParkBonus={monsterParkBonus} />
              )}
              </div>}
          </>
        )}
        </div>
      </div>
      )}

    </div>
  );
}
