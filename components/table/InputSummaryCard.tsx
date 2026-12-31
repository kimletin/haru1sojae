'use client';

import CardHeader from '@/components/ui/CardHeader';
import { epicZoneShortLabel } from '@/data/epicDungeonZones';
import { assetSlug } from '@/lib/assetSlug';
import { canLimitTrain } from '@/lib/calculator';

import type { InputValues, CharMeta } from '@/types';
import { getMonsterParkZone } from '@/data/monsterPark';

interface Props {
  inputs: InputValues;
  meta: CharMeta | null;
  /** 없으면 수정 버튼을 그리지 않는다 — 예시 화면처럼 고칠 대상이 없을 때 */
  onEditInfo?: () => void;
}

function toTimeStr(sessions: number): string {
  return `${sessions / 2}시간`;
}

// 가로형 셀 — [아이콘] 라벨 ········ 값. 한 줄이라 세로로 항목을 많이 넣을 수 있다
// (세로 박스형은 한 칸이 84px이라 네댓 항목만 넣어도 카드가 길어졌다).
//
// ⚠️ 줄어드는 쪽은 '값'이다. 라벨은 shrink-0 — 라벨이 잘리면 무슨 항목인지조차 알 수 없다.
//    반대로 두면 '에픽 …', '사 …'처럼 라벨만 사라진다.
function Cell({ label, icon, children }: { label: string; icon?: string; children: React.ReactNode }) {
  return (
    <div className="h-9 flex items-center gap-1 rounded-lg border border-gray-200 dark:border-zinc-700 px-1.5 min-w-0 overflow-hidden">
      {icon && <img src={`/icons/${assetSlug(icon)}.png`} alt="" className="w-5 h-5 object-contain shrink-0" />}
      <p className="text-[11px] font-semibold text-gray-500 dark:text-zinc-400 leading-none whitespace-nowrap shrink-0">{label}</p>
      <div className="ml-auto pl-1 text-[12px] font-semibold text-gray-800 dark:text-zinc-100 leading-tight text-right min-w-0 truncate">
        {children}
      </div>
    </div>
  );
}

// "정보 수정" 버튼 아이콘 (Feather edit, 사각형+연필)
function EditIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
    </svg>
  );
}

export default function InputSummaryCard({ inputs, meta: _meta, onEditInfo }: Props) {
  void _meta; // 보약 정보 카드 제거 후 meta 미사용 (시그니처는 호출부 호환 위해 유지)
  return (
    // 데스크톱에서 캐릭터 카드와 높이를 맞추기 위해 h-full (부모가 items-stretch)
    <div className="bg-white dark:bg-zinc-900 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-700 overflow-hidden lg:h-full flex flex-col">
      <CardHeader title="입력 정보" className="relative">
        {onEditInfo && (
        <button
          onClick={onEditInfo}
          aria-label="정보 수정"
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-800 dark:text-zinc-400 dark:hover:text-zinc-100 transition-colors cursor-pointer"
        >
          <EditIcon />
        </button>
        )}
      </CardHeader>
      {/* 2열 가로형 — 사냥터만 이름이 길어 한 행을 다 쓴다 */}
      <div className="grid grid-cols-2 gap-1.5 px-4 py-3">
        <Cell label="일 평균 재획" icon="소재비">{toTimeStr(inputs.dailySessions)}</Cell>
        {/* 룬·버닝은 뺀 값 — 부스터에만 더해지는 둘과 달리 이건 사냥 경험치 전반에 걸린다.
            아이콘은 정보 수정 창의 '추가 경험치' 줄과 같은 걸 쓴다 */}
        <Cell label="추가 경험치" icon="추가 경험치">{inputs.expBonus.toLocaleString('ko-KR')}%</Cell>

        <Cell label="30분 부스터" icon="VIP 부스터">{inputs.booster30min}개</Cell>
        <Cell label="1일 부스터" icon="VIP 부스터">{inputs.booster1day}개</Cell>

        <Cell label="마스터라벨" icon="마스터라벨">{inputs.masterLabelCount}부위</Cell>
        {/* 레벨이 낮거나 수련 지역 밖이면 쓸 수 없다 — 효율표와 같은 판단(canLimitTrain)을 쓴다 */}
        <Cell label="한계 수련" icon="한계 수련">
          {canLimitTrain(inputs) ? `${inputs.limitTrainingStage}단계` : '-'}
        </Cell>

        {/* 라벨은 '몬파'로 줄인다 — 지역 이름('울티마 폴리스')이 값으로 들어가는 칸이라
            라벨까지 길면 값이 밀린다. 효율표 항목명에서도 이미 쓰는 축약이다. */}
        <Cell label="몬파" icon={getMonsterParkZone(inputs.charLevel)}>{getMonsterParkZone(inputs.charLevel)}</Cell>
        <Cell label="에픽 던전" icon={inputs.epicDungeonZone}>{epicZoneShortLabel(inputs.epicDungeonZone)}</Cell>

        {/* 사냥터 이름이 제일 길다('울티마 폴리스 칼리고 나루터 1') — 한 행을 다 줘서 안 잘리게 */}
        <div className="col-span-2">
          <Cell label="사냥터" icon={inputs.huntingRegion}>{inputs.huntingGround}</Cell>
        </div>
      </div>
    </div>
  );
}
