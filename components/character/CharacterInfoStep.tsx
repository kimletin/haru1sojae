'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { assetSlug } from '@/lib/assetSlug';
import { epicZoneShortLabel } from '@/data/epicDungeonZones';
import ExpBonusModal from '@/components/character/ExpBonusModal';
import { DOPING_DEFAULTS, GEAR_KEYS, sumExpDoping, mergeDoping, pickStoredDoping, type ExpBonusAuto } from '@/data/expDoping';
import { LIMIT_TRAINING_STAGES, LIMIT_TRAINING_MAX_STAGE } from '@/lib/calculator';
import type { InputValues } from '@/types';
import { DEFAULT_INPUTS, RESET_KEEP_KEYS } from '@/data/defaults';
import { EPIC_DUNGEON_ZONES, getEpicDungeonZone } from '@/data/epicDungeonZones';
import { HUNTING_REGIONS, getDefaultHunting, regionMinLevel, regionShortLabel } from '@/data/huntingGrounds';
import type { HuntingGround } from '@/data/huntingGrounds';
import { MONSTER_PARK_ZONES, getMonsterParkZone } from '@/data/monsterPark';
import { MASTER_LABEL_MAX } from '@/lib/calculator';
import TooltipWrapper from '@/components/ui/TooltipWrapper';

interface Props {
  charName: string;
  /** API가 읽어 온 패시브/스킬 값들 (도핑 key → %) — expBonusAuto()가 만든다.
   *  null이면 API 정보가 없는 캐릭터(직접 추가)라 패시브/스킬도 직접 입력한다. */
  expBonusAuto?: ExpBonusAuto | null;
  initialInputs: InputValues;
  onSubmit: (inputs: InputValues) => void;
  onBack?: () => void;             // 있을 때만 "뒤로" 표시
  submitLabel?: string;           // 제출 버튼 라벨 (기본 '추가')
  disableIfUnchanged?: boolean;   // 변경 없으면 제출 버튼 비활성화
  loadSources?: { name: string; inputs: InputValues }[]; // "불러오기"로 시세·가격 복사할 다른 캐릭터 목록
  apiMasterLabelCount?: number | null; // API가 조회한 실제 착용 개수 (해당 버튼에 점 표시)
}


// 초기화/불러오기가 건드리는 1열(시세+도핑 가격) 필드
const PRICE_KEYS = [
  'waterBottleRate', 'mesoMarketRate',
  'price50', 'price70', 'price3x', 'price4x',
  'priceSmallBooster', 'priceLargeBooster',
  'priceHunterTitle', 'priceBloodRingMeso', 'priceBoostringMeso', 'priceJungpenMeso', 'jungpenDays',
  'priceGoldrichBank',
] as const;

function toTimeStr(sessions: number): string {
  return `${sessions / 2}시간`;
}

function mobLevelLabel(mobs: { level: number; count: number }[]): string {
  const levels = [...new Set(mobs.map(m => m.level))];
  return levels.length === 1 ? `Lv.${levels[0]}` : levels.map(l => `Lv.${l}`).join('/');
}

// 숫자 입력 (라벨 + 단위)
function NumField({ label, value, onChange, unit = '메소', max = 9_999_999_999, min = 0, disabled, width = 'w-[130px] lg:w-[120px]', icon, tip }: {
  label: string; value?: number; onChange?: (v: number) => void; unit?: string; max?: number; min?: number; disabled?: boolean; width?: string; icon?: string;
  tip?: React.ReactNode; // 넘기면 라벨 우측에 물음표 툴팁이 붙는다
}) {
  const [focused, setFocused] = useState(false);
  // 값이 0(미입력)이면 빈칸으로 표시(placeholder "0"). 포커스 중엔 콤마 없이 원본, 벗어나면 콤마로 구분. 키보드 닫힘은 감지하지 않음.
  const display = disabled || !value ? '' : focused ? String(value) : value.toLocaleString('ko-KR');

  return (
    <div className="flex items-center gap-2 py-0.5">
      {icon && <img src={`/icons/${assetSlug(icon)}.png`} alt="" className={`w-5 h-5 shrink-0 object-contain ${disabled ? 'opacity-40' : ''}`} />}
      <div className="flex items-center gap-1 flex-1 min-w-0">
        <label className={`text-[13px] lg:text-xs whitespace-nowrap ${disabled ? 'text-gray-400 dark:text-zinc-500' : 'text-gray-700 dark:text-zinc-300'}`}>{label}</label>
        {tip && <TooltipIcon text={tip} />}
      </div>
      {/* 모바일: 입력창 실제 font-size는 16px(확대 방지), scale로 시각적으로만 12px처럼 보이게 축소. 데스크톱(lg)은 원래 11px 그대로 */}
      <div className={`relative ${width} h-[24px] overflow-visible`}>
        <input
          type="text"
          inputMode="numeric"
          value={display}
          placeholder={disabled ? '' : '0'}
          disabled={disabled}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
          onChange={e => {
            const raw = Number(e.target.value.replace(/[^0-9]/g, ''));
            if (!isNaN(raw)) onChange?.(Math.min(Math.max(raw, min), max));
          }}
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 scale-75 w-[calc(100%/0.75)] h-[calc(100%/0.75)] text-[16px] border-[2.6667px] rounded-[5.3333px] px-[8px] ${unit ? 'pr-[32px]' : ''} lg:static lg:translate-x-0 lg:translate-y-0 lg:scale-100 lg:w-full lg:h-full lg:text-[11px] lg:border-2 lg:rounded lg:px-1.5 ${unit ? 'lg:pr-6' : ''} text-center py-0 focus:outline-none ${disabled ? 'border-gray-200 dark:border-zinc-700 bg-gray-100 dark:bg-zinc-800 text-gray-400 dark:text-zinc-500 cursor-not-allowed' : 'border-yellow-400 dark:border-yellow-600 bg-yellow-50 dark:bg-zinc-800 text-gray-900 dark:text-zinc-100 focus:ring-2 focus:ring-yellow-400'}`}
        />
        {unit && <span className="absolute right-1.5 top-1/2 -translate-y-1/2 text-xs lg:text-[10px] text-gray-400 dark:text-zinc-500 pointer-events-none">{unit}</span>}
      </div>
    </div>
  );
}

/** 스테퍼 행(일 평균 재획 · 부스터)의 주황 수치를 '추가 경험치 %'와 같은 세로선에서 끝내려고 당기는 값.
 *
 *  두 행은 값 뒤에 붙는 것이 다르다 — 스테퍼는 [gap 2][▲][gap 2][▼](lg 44px · 모바일 52px),
 *  추가 경험치는 [gap 8][수정 버튼](lg 50px · 모바일 58px). '수정'은 ▲▼ 합친 폭이라
 *  양쪽 다 6px 모자라, 그만큼 오른쪽 여백을 준다.
 *  ⚠️ '수정' 버튼 폭이나 ▲▼ 크기를 바꾸면 이 값도 다시 계산해야 한다. */
const STEPPER_VALUE_PULL = 'mr-1.5';

// 개수 입력 (라벨 + ▲▼ 버튼, 일 평균 재획과 동일한 형태)
function StepperField({ label, icon, value, onChange, min = 0, max = 99, unit = '개' }: {
  label: string; icon?: string; value: number; onChange: (v: number) => void; min?: number; max?: number; unit?: string;
}) {
  return (
    <div className="flex items-center gap-2 py-0.5">
      {icon && <img src={`/icons/${assetSlug(icon)}.png`} alt="" className="w-6 h-6 lg:w-5 lg:h-5 shrink-0 object-contain" />}
      <label className="text-[13px] lg:text-xs whitespace-nowrap flex-1 text-gray-700 dark:text-zinc-300">{label}</label>
      <div className="flex items-center gap-0.5">
        <span className={`text-[13px] lg:text-xs font-semibold text-orange-400 dark:text-orange-300 ${STEPPER_VALUE_PULL}`}>{value}{unit}</span>
        <button onClick={() => onChange(Math.min(max, value + 1))} className={stepBtn}>▲</button>
        <button onClick={() => onChange(Math.max(min, value - 1))} className={stepBtn}>▼</button>
      </div>
    </div>
  );
}

const sectionLabel = 'text-xs text-orange-500 dark:text-orange-400 font-bold mb-1';

/** % 입력칸(룬 추가 경험치 · 사냥터 버닝) 폭 — 메소 금액칸(130/120px)만큼 넓을 이유가 없다.
 *  세 자리가 보통이고 네 자리를 적어도 들어간다 — 안쪽에서 테두리 4px · 좌우 패딩 5.6px ·
 *  단위('%') 자리 22.5px(pr-6)를 빼면 lg에서 글자 자리가 32px 남는데 네 자리가 약 27px다. */
const PCT_FIELD_WIDTH = 'w-[64px]';

/** 모달 안 작은 버튼(30일/90일 정펜 · 추가 경험치 '수정') 공용 사양 — 색·높이·모서리만 정한다.
 *  ⚠️ 가로 폭(min-w·px)은 여기 두지 않는다. 나란히 선 토글은 폭이 같아야 해서 호출하는 쪽에서
 *     min-w와 패딩을 붙이고, '수정'은 ▲▼ 합친 폭에 맞춘 고정 폭을 받는다 — 여기에 px-2가
 *     남아 있으면 글자+패딩이 그 폭보다 커져서(flex 항목의 자동 최소 크기) 도로 벌어진다. */
function toggleBtn(active: boolean): string {
  return 'h-[24px] text-[12px] lg:text-[11px] font-medium rounded border-2 transition-colors cursor-pointer '
    + (active
      ? 'bg-orange-500 border-orange-500 text-white'
      : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400 hover:border-orange-400');
}

/** ▲▼ 스테퍼 버튼 — 테두리·배경·글자색을 위 toggleBtn(꺼짐 상태)과 같은 양식으로 맞춘다.
 *  ⚠️ toggleBtn을 그대로 쓰지 않는 이유는 정사각이라서다 — 그쪽의 px-2·h-[24px]와
 *     여기 w-6 h-6 lg:w-5 lg:h-5가 같은 속성이라 Tailwind에서 어느 쪽이 이길지 순서에 달린다.
 *  글자에 주황 호버가 더 붙는 것만 다르다(눌러서 값이 변하는 버튼이라 남겨 둔다). */
const stepBtn = 'w-6 h-6 lg:w-5 lg:h-5 flex items-center justify-center text-xs lg:text-[10px] font-medium '
  + 'rounded border-2 border-gray-300 dark:border-zinc-600 bg-white dark:bg-zinc-800 '
  + 'text-gray-600 dark:text-zinc-400 hover:border-orange-400 hover:text-orange-500 transition-colors cursor-pointer';

/** 스크롤 영역 안에서 선택된 버튼을 세로 가운데로 당긴다.
 *  네이티브 scrollIntoView는 모달 자체의 스크롤까지 건드려서 쓰지 않는다. */
function centerY(btn: HTMLElement | null, box: HTMLElement | null) {
  if (!btn || !box) return;
  const b = btn.getBoundingClientRect();
  const c = box.getBoundingClientRect();
  box.scrollTop = Math.max(0, b.top - c.top + box.scrollTop - box.clientHeight / 2 + btn.clientHeight / 2);
}

/** 몬스터파크 · 에픽 던전 · 사냥터 지역 3열 그리드의 한 칸 — 아이콘 위, 이름 아래. */
function ZoneTile({ icon, label, active, locked, onClick }: {
  icon: string; label: string; active: boolean; locked: boolean; onClick: () => void;
}) {
  return (
    <button
      onClick={() => { if (!locked) onClick(); }}
      disabled={locked}
      className={
        'h-14 p-0.5 flex flex-col items-center justify-center gap-0.5 rounded border-2 text-[10px] lg:text-[9px] transition-colors ' +
        (locked
          ? 'opacity-40 cursor-not-allowed bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400'
          : active
            ? 'bg-orange-500 border-orange-500 text-white cursor-pointer'
            : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400 hover:border-orange-400 cursor-pointer')
      }
    >
      <img src={`/icons/${assetSlug(icon)}.png`} alt="" className="w-8 h-8 shrink-0 object-contain" />
      <span className="font-medium leading-tight text-center px-0.5">{label}</span>
    </button>
  );
}

function TooltipIcon({ text }: { text: React.ReactNode }) {
  return (
    <TooltipWrapper tip={text} tipClassName="w-52">
      <span className="text-[10px] text-gray-400 dark:text-zinc-500 border border-gray-300 dark:border-zinc-600 rounded-full w-4 h-4 flex items-center justify-center cursor-default select-none shrink-0">?</span>
    </TooltipWrapper>
  );
}

export default function CharacterInfoStep({ charName, expBonusAuto = null, initialInputs, onSubmit, onBack, submitLabel = '추가', disableIfUnchanged = false, loadSources = [], apiMasterLabelCount = null }: Props) {
  const [d, setD] = useState<InputValues>(initialInputs);
  const [showLoad, setShowLoad] = useState(false);
  const [showDoping, setShowDoping] = useState(false);
  const set = <K extends keyof InputValues>(key: K, value: InputValues[K]) =>
    setD(prev => ({ ...prev, [key]: value }));

  const fromApi = expBonusAuto !== null;

  // 실제로 쓰는 선택 = 저장값 + API가 읽은 패시브/스킬 + 기본 소모품.
  // 패시브/스킬은 저장하지 않으므로 캐릭터 갱신(1분 쿨다운)이 auto를 새로 내려 주면 바로 반영된다.
  const doping = useMemo(() => mergeDoping(d.expDoping, expBonusAuto), [d.expDoping, expBonusAuto]);

  // 합계를 입력값에 반영한다 — 모달을 안 열어도 숫자가 맞게 나오도록.
  // ⚠️ expBonusAuto는 부모가 useMemo로 고정해 줘야 한다. 매 렌더 새 객체여도 합계가 같으면
  //    prev를 그대로 돌려주므로 상태는 안 바뀌지만, 쓸데없이 돌긴 한다.
  useEffect(() => {
    const total = sumExpDoping(doping);
    setD(prev => (prev.expBonus === total ? prev : { ...prev, expBonus: total }));
  }, [doping]);

  const unchanged = disableIfUnchanged && JSON.stringify(d) === JSON.stringify(initialInputs);

  const selectGround = (region: string, ground: HuntingGround) => {
    setD(prev => ({
      ...prev,
      huntingRegion: region,
      huntingGround: ground.name,
      huntingMobs: ground.mobs,
      monsterLevel: ground.mobs[0].level,
      mobCount: ground.mobs.reduce((s, m) => s + m.count, 0),
      boosterMonsterLevel: ground.boosterLevel ?? ground.mobs[ground.mobs.length - 1].level,
    }));
  };

  // 초기화: 기본값(DEFAULT_INPUTS)으로 되돌린다. 0으로 비우면 시세가 0이 되어 효율표가 통째로
  // '-'가 되고 사용자가 열 칸 넘게 다시 채워야 했다. 기본 시세·가격은 계속 갱신하므로 최신값으로 복귀한다.
  // 캐릭터 본인의 값(레벨)은 그대로 둔다.
  const handleReset = () => {
    setD(prev => {
      const next = { ...prev, ...DEFAULT_INPUTS };
      for (const k of RESET_KEEP_KEYS) (next as Record<string, unknown>)[k] = prev[k];
      // 에픽 던전·몬파는 최하위 지역이 아니라 캐릭터 레벨에 맞는 지역으로,
      // 마스터라벨은 0이 아니라 API가 조회한 실착 개수로 되돌린다(조회값이 없을 때만 기본값)
      next.epicDungeonZone = getEpicDungeonZone(next.charLevel);
      next.monsterParkZone = getMonsterParkZone(next.charLevel);
      if (apiMasterLabelCount != null) next.masterLabelCount = apiMasterLabelCount;
      // 사냥터도 레벨에 맞는 곳으로 (캐릭터 추가 때와 같은 함수)
      const { region, ground } = getDefaultHunting(next.charLevel);
      next.huntingRegion = region;
      next.huntingGround = ground.name;
      next.huntingMobs = ground.mobs;
      next.monsterLevel = ground.mobs[0].level;
      next.mobCount = ground.mobs.reduce((s, m) => s + m.count, 0);
      next.boosterMonsterLevel = ground.boosterLevel ?? ground.mobs[ground.mobs.length - 1].level;
      // 도핑(소모품·PC방)은 기본값으로 되돌린다. 칭호·정펜·반지는 캐릭터의 장비라 남긴다.
      // API 캐릭터의 패시브/스킬은 저장돼 있지 않아 여기서 비워도 mergeDoping이 다시 섞어 준다.
      next.expDoping = { ...DOPING_DEFAULTS };
      for (const k of GEAR_KEYS) if (prev.expDoping?.[k] !== undefined) next.expDoping[k] = prev.expDoping[k];
      next.expBonus = sumExpDoping(mergeDoping(next.expDoping, expBonusAuto));
      return next;
    });
  };

  // 불러오기: 선택한 캐릭터의 1열(시세+도핑 가격) 값만 복사
  const handleLoad = (src: InputValues) => {
    // 키가 유니온이라 for 루프로 대입하면 개별 타입이 좁혀지지 않는다(jungpenDays는 30|90) → 한 번에 합친다
    const picked = Object.fromEntries(PRICE_KEYS.map(k => [k, src[k]])) as Partial<InputValues>;
    setD(prev => ({ ...prev, ...picked }));
    setShowLoad(false);
  };

  const currentRegion = HUNTING_REGIONS.find(r => r.name === d.huntingRegion) ?? HUNTING_REGIONS[0];

  // 모달 최초 오픈 시에만 선택된 사냥터로 자동 스크롤 (이후 클릭으로 선택 바뀌어도 재실행 안 함 — 의존성 배열 비움)
  // 컨테이너 내부에서만 스크롤 위치를 계산해 적용 — 네이티브 scrollIntoView는 모달 자체의 스크롤까지 건드려서 사용하지 않음
  const activeGroundRef = useRef<HTMLButtonElement>(null);
  const groundScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame2 = 0;
    const frame1 = requestAnimationFrame(() => {
      frame2 = requestAnimationFrame(() => {
        centerY(activeGroundRef.current, groundScrollRef.current);
      });
    });
    return () => { cancelAnimationFrame(frame1); cancelAnimationFrame(frame2); };
  }, []);

  return (
    <div className="flex flex-col">
      <p className="text-xs text-gray-500 dark:text-zinc-400 mb-3">
        <span className="font-bold text-gray-800 dark:text-zinc-200">{charName}</span> 님의 정보를 입력하세요
      </p>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-x-4 gap-y-2">
        {/* 1열: 시세 정보 */}
        <div className="min-w-0">
          <p className={sectionLabel}>시세 정보</p>
          <NumField label="물통 시세" value={d.waterBottleRate} onChange={v => set('waterBottleRate', v)} unit="원" max={9999} icon="메소" />
          <NumField label="메소마켓 시세" value={d.mesoMarketRate} onChange={v => set('mesoMarketRate', v)} unit="메포" max={9999} icon="메포" />
          <div className="border-t border-gray-100 dark:border-zinc-700 mt-1.5 pt-1.5">
            <p className="text-[11px] text-orange-500 dark:text-orange-400 font-semibold mb-0.5">30분 도핑</p>
            <NumField label="추가 경험치 50%" value={d.price50} onChange={v => set('price50', v)} icon="추가 경험치 50%" />
            <NumField label="추가 경험치 70%" value={d.price70} onChange={v => set('price70', v)} icon="추가 경험치 70%" />
            <NumField label="경험치 3배 쿠폰" value={d.price3x} onChange={v => set('price3x', v)} icon="경험치 3배 쿠폰" />
            <NumField label="경험치 4배 쿠폰" value={d.price4x} onChange={v => set('price4x', v)} icon="경험치 4배 쿠폰" />
            <NumField label="소경축비" value={d.priceSmallBooster} onChange={v => set('priceSmallBooster', v)} icon="소경축비" />
            <NumField label="고농축비" value={d.priceLargeBooster} onChange={v => set('priceLargeBooster', v)} icon="고농축비" />
          </div>
          <div className="border-t border-gray-100 dark:border-zinc-700 mt-1.5 pt-1.5">
            <p className="text-[11px] text-orange-500 dark:text-orange-400 font-semibold mb-0.5">30일 도핑</p>
            <NumField label="부티크 사냥 칭호" value={d.priceHunterTitle} onChange={v => set('priceHunterTitle', v)} icon="부티크 사냥 칭호" />
            <NumField label="혈맹의 반지" value={d.priceBloodRingMeso} onChange={v => set('priceBloodRingMeso', v)} icon="혈맹의 반지" />
            <NumField label="경험치 부스트링" value={d.priceBoostringMeso} onChange={v => set('priceBoostringMeso', v)} icon="경험치 부스트링" />
            {/* 30일권·90일권이 따로 팔려, 고른 기간의 실제 가격을 넣으면 계산에서 30일 기준으로 환산한다 */}
            <NumField label="정령의 펜던트" value={d.priceJungpenMeso} onChange={v => set('priceJungpenMeso', v)} icon="정령의 펜던트" />
            <div className="flex items-center justify-end py-0.5 pl-7">
              <div className="flex gap-1">
                {([30, 90] as const).map(days => (
                  <button
                    key={days}
                    onClick={() => set('jungpenDays', days)}
                    className={'min-w-[68px] px-2 ' + toggleBtn((d.jungpenDays ?? 30) === days)}
                  >
                    {days}일 정펜
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="border-t border-gray-100 dark:border-zinc-700 mt-1.5 pt-1.5">
            <p className="text-[11px] text-orange-500 dark:text-orange-400 font-semibold mb-0.5">이벤트 BM</p>
            <NumField label="골드리치의 저금통" value={d.priceGoldrichBank} onChange={v => set('priceGoldrichBank', v)} icon="골드리치의 저금통" />
          </div>
        </div>

        {/* 2열: 사냥 정보 + 부스터 + 마스터라벨 + 한계 수련 + 몬스터파크 */}
        <div className="min-w-0 pt-2 border-t border-gray-100 dark:border-zinc-700 lg:pt-0 lg:border-t-0 lg:border-l lg:pl-4">
          <div>
            <p className={sectionLabel}>사냥 정보</p>
            <div className="flex items-center gap-2 py-0.5">
              <img src={`/icons/${assetSlug('소재비')}.png`} alt="" className="w-6 h-6 lg:w-5 lg:h-5 shrink-0 object-contain" />
              <label className="text-[13px] lg:text-xs whitespace-nowrap flex-1 text-gray-700 dark:text-zinc-300">일 평균 재획</label>
              <div className="flex items-center gap-0.5">
                <span className={`text-[13px] lg:text-xs font-semibold text-orange-400 dark:text-orange-300 ${STEPPER_VALUE_PULL}`}>{toTimeStr(d.dailySessions)}</span>
                <button
                  onClick={() => set('dailySessions', Math.min(48, d.dailySessions + 1))}
                  className={stepBtn}
                >▲</button>
                <button
                  onClick={() => set('dailySessions', Math.max(0, d.dailySessions - 1))}
                  className={stepBtn}
                >▼</button>
              </div>
            </div>
          </div>

          {/* 추가 경험치 획득량 — 한계 수련 배율이 이 값까지 포함해 곱해진다.
              입력칸 없이 [수정] 버튼이 여는 이중 모달에서만 정한다 — 항목마다 %가 정해져 있어 직접 적을 이유가
              없고, 직접 적게 두면 API가 읽어 온 값과 엇갈렸을 때 어느 쪽이 맞는지 알 수 없다. */}
          <div className="border-b border-gray-100 dark:border-zinc-700 mb-2 pb-2">
            <div className="flex items-center gap-2 py-0.5">
              <img src={`/icons/${assetSlug('추가 경험치')}.png`} alt="" className="w-5 h-5 shrink-0 object-contain" />
              <span className="flex-1 min-w-0 text-[13px] lg:text-xs whitespace-nowrap text-gray-700 dark:text-zinc-300">추가 경험치</span>
              <span className="text-[13px] lg:text-xs font-semibold text-orange-400 dark:text-orange-300">
                {d.expBonus.toLocaleString('ko-KR')}%
              </span>
              {/* 폭은 ▲▼ 두 버튼을 합친 크기와 같게 맞춘다 — w-6+gap-0.5+w-6 = 3.125rem,
                  lg는 w-5+gap-0.5+w-5 = 2.625rem.
                  ⚠️ px로 적으면 안 된다 — html이 font-size:15px이라 1rem이 15px다. 16px로 환산해
                     42px이라 적었다가 2.6px 넓어 어긋났다. 버튼 쪽도 간격과 같은 rem으로 센다.
                  ⚠️ 이 값을 바꾸면 스테퍼 수치를 당기는 STEPPER_VALUE_PULL도 다시 계산해야 한다. */}
              <button
                onClick={() => setShowDoping(true)}
                className={'shrink-0 w-[3.125rem] lg:w-[2.625rem] ' + toggleBtn(false)}
              >수정</button>
            </div>
          </div>

          {/* 바로 위 '부스터 사용 시 추가 경험치 획득량'과 이어지는 내용이라 구분선 없이 간격만 둔다 */}
          <div className="mt-2">
            <div className="flex items-center gap-1 mb-1">
              <span className="text-xs text-orange-500 dark:text-orange-400 font-bold">30분 내 사용 부스터</span>
              <TooltipIcon text={<>부스터를 많이 사용할수록 30분 도핑<br />아이템들의 효율이 상승합니다</>} />
            </div>
            <StepperField label="VIP/HEXA 부스터" icon="VIP 부스터" value={d.booster30min} onChange={v => set('booster30min', v)} />
            <div className="flex items-center gap-1 mt-2 mb-1">
              <span className="text-xs text-orange-500 dark:text-orange-400 font-bold">1일 평균 사용 부스터</span>
              <TooltipIcon text={<>부스터를 많이 사용할수록 30일 도핑<br />아이템들의 효율이 상승합니다</>} />
            </div>
            <StepperField label="VIP/HEXA 부스터" icon="VIP 부스터" value={d.booster1day} onChange={v => set('booster1day', v)} />

            {/* 룬 — 부스터를 어떤 룬 상태에서 쓰는지. 부스터 경험치는 받는 경험치 자체라
                그때 걸려 있는 보너스 전부에 비례한다(getBoosterExpMult).
                ⚠️ 추가 경험치와 따로 두는 이유는 한계 수련이 룬 배율을 안 받기 때문이다.
                ⚠️ 없음/일반/축복 버튼이 아니라 수치로 받는다 — 이벤트로 룬 경험치가 늘어나는
                   기간이 있어 고정 단계로는 그때 값을 적을 수 없다(사냥터 버닝과 같은 이유). */}
            <div className="flex items-center gap-1 mt-2 mb-1">
              <span className="text-xs text-orange-500 dark:text-orange-400 font-bold">부스터 사용 조건</span>
              <TooltipIcon text={<>부스터 사용 시 룬 추가 경험치를 입력하세요</>} />
            </div>
            <NumField label="룬 추가 경험치" icon="룬" unit="%" max={9999} width={PCT_FIELD_WIDTH}
              value={d.runePct} onChange={v => set('runePct', v)} />
          </div>

          <div className="border-t border-gray-100 dark:border-zinc-700 mt-2 pt-2">
            <div className="flex items-center gap-1 mb-1">
              <span className="text-xs text-orange-500 dark:text-orange-400 font-bold">마스터라벨</span>
              <TooltipIcon text={<>착용 부위 수에 따라 마스터라벨 성장<br />플러스의 추가 경험치가 달라집니다<br /><br />버튼 우측 상단의 점은 실제 착용 중인<br />마스터라벨 부위 개수입니다</>} />
            </div>
            <div className="flex items-center gap-2 py-0.5">
              <img src={`/icons/${assetSlug('마스터라벨 성장 플러스')}.png`} alt="" className="w-6 h-6 lg:w-5 lg:h-5 shrink-0 object-contain" />
              <label className="text-[13px] lg:text-xs whitespace-nowrap flex-1 text-gray-700 dark:text-zinc-300">착용 부위 수</label>
              <div className="flex gap-1">
                {Array.from({ length: MASTER_LABEL_MAX + 1 }, (_, n) => {
                  const selected = d.masterLabelCount === n;
                  const isApi = apiMasterLabelCount === n;
                  return (
                    <button
                      key={n}
                      // 실착 값(점 표시)을 다시 고르면 수동 고정을 풀어 API를 따라가게 한다
                      onClick={() => set('masterLabelCount', n)}
                      className={
                        'relative w-6 h-6 lg:w-5 lg:h-5 flex items-center justify-center text-[12px] lg:text-[10px] font-medium rounded border-2 transition-colors cursor-pointer ' +
                        (selected
                          ? 'bg-orange-500 border-orange-500 text-white'
                          : 'bg-white dark:bg-zinc-800 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-400 hover:border-orange-400')
                      }
                    >
                      {n}
                      {/* API가 조회한 실제 착용 개수 표시 — 선택 상태와 무관하게 항상 보이게 */}
                      {isApi && (
                        <span className={'absolute -top-1 -right-1 w-1.5 h-1.5 rounded-full ring-1 ' + (selected ? 'bg-white ring-orange-500' : 'bg-orange-500 ring-white dark:ring-zinc-900')} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            <NumField
              label="마라벨 비용"
              value={d.masterLabelCost}
              onChange={v => set('masterLabelCost', v)}
              max={99_999_999_999}
              icon="마스터라벨"
              tip={<>마스터라벨에는 스펙적인 요소가 포함되어 있기에 그 가치가 개인에 따라 다릅니다.<br /><br />성장 플러스 가격만 고려<br />→ 마라벨 비용 0메소<br />마라벨 + 성장 플러스 가격 고려<br />→ 마라벨 비용 입력</>}
            />
          </div>

          {/* 한계 수련 — 290레벨부터 쓸 수 있어 그 아래에선 효율표가 '-'로 나온다 */}
          <div className="border-t border-gray-100 dark:border-zinc-700 mt-2 pt-2">
            <div className="flex items-center gap-1 mb-0.5">
              <span className="text-xs text-orange-500 dark:text-orange-400 font-bold">한계 수련</span>
              {/* 단계표는 LIMIT_TRAINING_STAGES에서 그린다 — 손으로 적으면 수치가 바뀔 때 어긋난다 */}
              <TooltipIcon text={<>
                <span className="flex flex-col gap-0.5">
                  <span className="flex justify-between gap-1 opacity-70">
                    <span>단계</span><span>최종뎀</span><span>경험치</span>
                  </span>
                  {LIMIT_TRAINING_STAGES.map(([rate, dmgCut], i) => (
                    <span key={i} className="flex justify-between gap-1">
                      <span>{i + 1}</span><span>-{dmgCut}%</span><span>{rate}배</span>
                    </span>
                  ))}
                </span>
              </>} />
            </div>
            <StepperField label="한계 수련 단계" icon="한계 수련" value={d.limitTrainingStage}
              onChange={v => set('limitTrainingStage', v)} min={1} max={LIMIT_TRAINING_MAX_STAGE} unit="단계" />
          </div>

          {/* 2열 끝: 몬스터파크 */}
          <div className="border-t border-gray-100 dark:border-zinc-700 mt-2 pt-2">
            <p className={sectionLabel}>몬스터파크</p>
            <div className="grid grid-cols-4 gap-1.5 mb-0.5">
              {MONSTER_PARK_ZONES.map(({ zone, minLevel }) => (
                <ZoneTile
                  key={zone}
                  icon={zone}
                  label={zone}
                  active={d.monsterParkZone === zone}
                  locked={d.charLevel < minLevel}
                  onClick={() => set('monsterParkZone', zone)}
                />
              ))}
            </div>
          </div>
        </div>

        {/* 3열: 장소 선택 — 에픽 던전 + 사냥터
            (데스크톱은 1열 기준 높이 맞춤, 사냥터 목록만 남는 높이를 먹으며 스크롤 / 모바일은 자연 높이) */}
        <div className="relative min-w-0 pt-2 border-t border-gray-100 dark:border-zinc-700 lg:pt-0 lg:border-t-0 lg:border-l">
          <div className="flex flex-col lg:absolute lg:inset-0 lg:pl-4">
            <p className={sectionLabel}>에픽 던전</p>
            <div className="grid grid-cols-4 gap-1.5 mb-0.5">
              {EPIC_DUNGEON_ZONES.map(({ zone: val, minLevel: minLv }) => (
                // val은 계산 키(data/epicDungeonZones.ts)라 그대로 두고 화면 표기만 바꾼다
                <ZoneTile
                  key={val}
                  icon={val}
                  label={epicZoneShortLabel(val)}
                  active={d.epicDungeonZone === val}
                  locked={d.charLevel < minLv}
                  onClick={() => set('epicDungeonZone', val)}
                />
              ))}
            </div>
            <p className={sectionLabel + ' border-t border-gray-100 dark:border-zinc-700 mt-2 pt-2'}>사냥터</p>
            <div className="grid grid-cols-4 gap-1.5 mb-2">
              {HUNTING_REGIONS.map(r => (
                <ZoneTile
                  key={r.name}
                  icon={r.name}
                  label={regionShortLabel(r.name)}
                  active={r.name === d.huntingRegion}
                  locked={d.charLevel < regionMinLevel(r)}
                  onClick={() => { if (r.grounds.length > 0) selectGround(r.name, r.grounds[0]); }}
                />
              ))}
            </div>
            <div ref={groundScrollRef} className="border border-gray-200 dark:border-zinc-700 rounded max-h-[240px] lg:max-h-none lg:flex-1 lg:min-h-0 overflow-y-auto">
              {currentRegion.grounds.map(g => {
                const active = g.name === d.huntingGround;
                return (
                  <button
                    key={g.name}
                    ref={active ? activeGroundRef : undefined}
                    onClick={() => selectGround(currentRegion.name, g)}
                    className={
                      'w-full text-left px-2 py-1 flex items-center justify-between gap-1 transition-colors cursor-pointer ' +
                      (active ? 'bg-orange-500 text-white' : 'text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800')
                    }
                  >
                    <span className="text-[13px] lg:text-[11px] truncate">{g.name}</span>
                    <span className={'text-xs lg:text-[10px] shrink-0 ' + (active ? 'text-orange-100' : 'text-gray-400 dark:text-zinc-500')}>
                      {mobLevelLabel(g.mobs)}
                    </span>
                  </button>
                );
              })}
            </div>
            {/* 사냥터 버닝 — 사냥터 바로 아래. 단계가 바뀔 수 있어 수치를 직접 적게 둔다.
                ⚠️ 추가 경험치와 다른 칸이다 — 버닝은 부스터 경험치에만 더해지고
                   한계 수련 배율에는 안 들어간다(getBoosterBonusPct 참고). */}
            <div className="border-t border-gray-100 dark:border-zinc-700 mt-2 pt-1">
              <NumField label="사냥터 버닝" icon="사냥터 버닝" unit="%" max={9999} width={PCT_FIELD_WIDTH}
                value={d.burningPct} onChange={v => set('burningPct', v)} />
            </div>
          </div>
        </div>
      </div>

      {/* 하단 버튼 */}
      <div className="flex items-center justify-between mt-4 pt-3 border-t border-gray-100 dark:border-zinc-700">
        <div>
          {onBack && (
            <button
              onClick={onBack}
              className="px-4 py-1 text-[12px] font-semibold rounded border-2 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-300 hover:border-gray-400 dark:hover:border-zinc-500 transition-colors cursor-pointer"
            >뒤로</button>
          )}
        </div>
        <div className="flex items-center gap-2">
          {loadSources.length > 0 && (
            <div className="relative">
              <button
                onClick={() => setShowLoad(v => !v)}
                className="px-3 py-1 text-[12px] font-semibold rounded border-2 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-300 hover:border-orange-400 transition-colors cursor-pointer"
              >불러오기</button>
              {showLoad && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowLoad(false)} />
                  <div className="absolute bottom-full mb-1 right-0 z-20 min-w-[120px] max-h-48 overflow-y-auto bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-600 rounded-lg shadow-lg py-1">
                    {loadSources.map(s => (
                      <button
                        key={s.name}
                        onClick={() => handleLoad(s.inputs)}
                        className="w-full text-left px-3 py-1.5 text-[12px] text-gray-700 dark:text-zinc-300 hover:bg-orange-50 dark:hover:bg-zinc-700 transition-colors cursor-pointer truncate"
                      >{s.name}</button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
          <button
            onClick={handleReset}
            className="px-3 py-1 text-[12px] font-semibold rounded border-2 border-gray-300 dark:border-zinc-600 text-gray-600 dark:text-zinc-300 hover:border-orange-400 transition-colors cursor-pointer"
          >초기화</button>
          <button
            onClick={() => onSubmit(d)}
            disabled={unchanged}
            className={'px-5 py-1 text-[12px] font-semibold rounded border-2 transition-colors ' + (unchanged ? 'bg-gray-200 dark:bg-zinc-700 border-gray-200 dark:border-zinc-700 text-gray-400 dark:text-zinc-500 cursor-not-allowed' : 'bg-orange-500 border-orange-500 text-white hover:bg-orange-600 hover:border-orange-600 cursor-pointer')}
          >{submitLabel}</button>
        </div>
      </div>

      {/* 추가 경험치 고르기 — 정보 수정 위에 겹치는 이중 모달 */}
      {showDoping && (
        <ExpBonusModal
          selection={doping}
          auto={expBonusAuto}
          onApply={(selection, totalPct) => setD(prev => ({
            // 손대지 않은 API 칸은 저장하지 않는다 — 심볼을 키우거나 칭호를 바꿨을 때 옛 값이 남으면 안 된다.
            // 고친 칸은 저장해야 한다(안 그러면 적용 직후 API 값으로 되돌아간다).
            ...prev, expDoping: pickStoredDoping(selection, expBonusAuto), expBonus: totalPct,
          }))}
          onClose={() => setShowDoping(false)}
        />
      )}
    </div>
  );
}
