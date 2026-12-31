import { assetSlug } from '@/lib/assetSlug';
import TooltipWrapper from '@/components/ui/TooltipWrapper';

// 단계 뱃지 색 — 도착 단계 기준. 행이 0→1 / 1→2 둘뿐이라 진한 두 색만 쓴다
const STAGE_COLORS: Record<string, string> = {
  '1': 'bg-purple-600 text-white',
  '2': 'bg-purple-800 text-white',
};

// 몬파 추가 경험치: 평일·토 +0% / 일요일 +50% / 썬데이메이플 +300%
const MONPARK_VARIANT_COLORS: Record<string, string> = {
  '평일·토': 'bg-fuchsia-400 text-white',
  '일요일':  'bg-fuchsia-600 text-white',
  '썬데이':  'bg-fuchsia-800 text-white',
};

// 항목명(원본) → 아이콘 파일명(확장자 제외)
const ICON_MAP: Record<string, string> = {
  '추가경험치 50%': '추가 경험치 50%',
  '추가경험치 70%': '추가 경험치 70%',
  '3배 쿠폰': '경험치 3배 쿠폰',
  '4배 쿠폰': '경험치 4배 쿠폰',
  '소경축비': '소경축비',
  '고농축비': '고농축비',
  '부티크 사냥 칭호': '부티크 사냥 칭호',
  '혈맹의 반지': '혈맹의 반지',
  '경험치 부스트링': '경험치 부스트링',
  '정령의 펜던트': '정령의 펜던트',
  '마스터라벨 성장 플러스': '마스터라벨 성장 플러스',
  '챌린저스 EXP 패스': '챌린저스 EXP 패스',
  '한계 수련': '한계 수련',
  '골드리치의 저금통': '골드리치의 저금통',
};

const EPIC_ZONES = ['하이마운틴', '앵글러컴퍼니', '악몽선경', '아우룸 레기스'];

// 신규 항목 — 이름 뒤에 New 태그를 붙인다. 행 배경색은 한계 수련 초록과 겹쳐서 쓰지 않는다(2026-12-31)
// (2026-11-18 판매 종료로 모멘텀 패스 2종·돋보기 2종을 비웠다. 새 한시 상품이 나오면 여기 추가한다)
const NEW_ITEMS = new Set<string>(['챌린저스 EXP 패스', '한계 수련', '골드리치의 저금통']);

/** 신규 항목인지 — 이름 뒤 New 태그 */
export function isNewItem(name: string): boolean {
  // 한계 수련은 뒤에 단계가 붙는다(한계 수련 7단계) — 아이콘과 같은 규칙으로 앞부분만 본다
  if (name.startsWith('한계 수련')) return NEW_ITEMS.has('한계 수련');
  return NEW_ITEMS.has(name);
}

function NewBadge() {
  return (
    <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-orange-500 text-white text-[10px] font-bold ml-0.5 shrink-0">New</span>
  );
}

// 하위 → 상위 상품으로 갈아타는 업그레이드 행: 두 아이콘을 화살표로 함께 표시
const UPGRADE_MAP: Record<string, { from: { icon: string; label: string }; to: { icon: string; label: string } }> = {
  '추가경험치 50%→70%': { from: { icon: '추가 경험치 50%', label: '추경 50%' }, to: { icon: '추가 경험치 70%', label: '추경 70%' } },
  '소경축비→고농축비': { from: { icon: '소경축비', label: '소경축비' }, to: { icon: '고농축비', label: '고농축비' } },
  '3배 쿠폰→4배 쿠폰': { from: { icon: '경험치 3배 쿠폰', label: '3배 쿠폰' }, to: { icon: '경험치 4배 쿠폰', label: '4배 쿠폰' } },
};

function iconFor(name: string): string | null {
  const base = name.replace(/\s*\((?:메소|메포)\)$/, '').trim();
  if (ICON_MAP[base]) return ICON_MAP[base];
  // 정펜(메소)은 이름에 기간이 붙어(정령의 펜던트(90일)) 정확히 일치하지 않는다
  if (base.startsWith('정령의 펜던트')) return ICON_MAP['정령의 펜던트'];
  // 한계 수련은 뒤에 단계가 붙는다(한계 수련 7단계)
  if (base.startsWith('한계 수련')) return ICON_MAP['한계 수련'];
  // 효율표·가성비 순위의 'VIP 사우나' 행은 이벤트용 아이콘을 쓴다
  // (시뮬레이터 탭 잠수맵은 사우나·리조트가 합쳐지며 'MVP 리조트' 아이콘으로 통일됐다)
  if (name.startsWith('VIP 사우나')) return 'VIP 사우나 이벤트';
  for (const zone of EPIC_ZONES) if (name.startsWith(zone)) return zone;
  return null;
}

// 항목명(계산 키) → 표시명 치환 (입장권 → (메포샵) 등)
const DISPLAY_NAME: Record<string, string> = {
  // 계산 키(데이터 값)는 붙여 쓴 '앵글러컴퍼니' 그대로 두고 화면에서만 띄어 쓴다
  '앵글러컴퍼니': '앵글러 컴퍼니',
};

/** 표시용 라벨 변환. ItemName을 쓰지 않는 곳(입력 정보 카드 등)에서도 같은 표기를 쓰도록 export한다. */
export function displayLabel(text: string): string {
  if (DISPLAY_NAME[text]) return DISPLAY_NAME[text];
  return text
    .replace('추가경험치', '추가 경험치')
    .replace(/^(\d배 쿠폰)$/, '경험치 $1');
}

function Icon({ name }: { name: string }) {
  return <img src={`/icons/${assetSlug(name)}.png`} alt="" className="w-5 h-5 shrink-0 object-contain" />;
}

// 출발·도착을 뱃지 하나에 담는다 — '0단계 → 1단계'는 좁은 칸에서 너무 길어 줄바꿈을 유발했다
function StageBadge({ from, to }: { from: string; to: string }) {
  const cls = STAGE_COLORS[to] ?? 'bg-purple-600 text-white';
  return (
    <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold ${cls}`}>
      {from}→{to}단계
    </span>
  );
}

/** 몬스터파크 경험치에 합산된 보약 목록(CharMeta.monsterParkBonuses) — 몬파 행 끝에 아이콘 + 툴팁으로 보여준다 */
export type ParkBonus = { name: string; pct: number; icon: string | null };

export default function ItemName({ name, parkBonuses }: { name: string; parkBonuses?: ParkBonus[] | null }) {
  const up = UPGRADE_MAP[name];
  if (up) {
    return (
      <>
        <span className="inline-flex items-center gap-0.5">
          <Icon name={up.from.icon} />
          <span>{up.from.label}</span>
        </span>
        <span className="inline-flex items-center gap-0.5">
          <span className="mx-0.5 text-gray-400">→</span>
          <Icon name={up.to.icon} />
          <span>{up.to.label}</span>
        </span>
      </>
    );
  }

  const icon = iconFor(name);
  const iconEl = icon ? <Icon name={icon} /> : null;

  const stageMatch = name.match(/^(.*)\s+(\d)→(\d)단계$/);
  if (stageMatch) {
    return (
      <>
        <span className="inline-flex items-center gap-0.5">
          {iconEl}
          {displayLabel(stageMatch[1])}
        </span>
        <span className="inline-flex items-center gap-0.5 ml-0.5">
          <StageBadge from={stageMatch[2]} to={stageMatch[3]} />
        </span>
      </>
    );
  }

  const monparkMatch = name.match(/^몬스터파크\(([^)]*)\)\s*(.*)$/);
  if (monparkMatch) {
    const zone = monparkMatch[1];
    const variant = monparkMatch[2];
    const variantCls = MONPARK_VARIANT_COLORS[variant];
    // 어느 지역 기준 값인지는 맨 앞 지역 아이콘으로만 보여 준다 — 이름에 지역까지 붙이면
    // ('몬파: 카르시온 평일·토') 항목 칸에서 너무 길어져 평일·토/일요일/썬데이 뱃지가 밀렸다
    // 합산된 보약은 맨 뒤에 아이콘으로 — 툴팁 내용은 캐릭터 정보 카드의 보약 행과 같다
    return (
      <>
        <Icon name={zone} />
        몬스터파크
        {variant && (
          <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold ml-0.5 ${variantCls ?? 'bg-fuchsia-500 text-white'}`}>{variant}</span>
        )}
        {parkBonuses?.map(b => (
          <TooltipWrapper
            key={b.name}
            className="ml-0.5 shrink-0"
            // 효율표 항목 칸이 가운데 정렬이라 툴팁도 따라가므로, 캐릭터 정보 카드와 같이 좌측 정렬로 고정한다
            tipClassName="text-left"
            tip={<>
              <div className="text-orange-200 font-semibold mb-0.5">{b.name}</div>
              <div className="text-gray-200">몬스터파크 추가 경험치 <span className="text-orange-300">+{b.pct}%</span></div>
            </>}
          >
            {b.icon
              ? <img src={b.icon} alt={b.name} className="w-5 h-5 rounded block" />
              : <span className="w-5 h-5 flex items-center justify-center text-[10px] font-bold bg-orange-100 dark:bg-orange-900/40 text-orange-500 rounded">E</span>}
          </TooltipWrapper>
        ))}
      </>
    );
  }
  if (name.includes('(메소)')) {
    return (
      <>
        {iconEl}
        {displayLabel(name.replace('(메소)', ''))}
        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-amber-500 text-white text-[10px] font-bold ml-0.5 shrink-0">메소</span>
      </>
    );
  }
  if (name.includes('(메포)')) {
    return (
      <>
        {iconEl}
        {displayLabel(name.replace('(메포)', ''))}
        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-red-500 text-white text-[10px] font-bold ml-0.5 shrink-0">메포</span>
      </>
    );
  }
  return (
    <>
      {iconEl}
      {displayLabel(name)}
      {name === 'VIP 사우나' && <span className="shrink-0"> (1시간)</span>}
      {isNewItem(name) && <NewBadge />}
    </>
  );
}
