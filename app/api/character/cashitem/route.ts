import { NextRequest, NextResponse } from 'next/server';

const TIMEOUT_MS = 8000;

/** 마스터라벨 최대 착용 부위 수 */
const MASTER_LABEL_MAX = 5;

function fetchWithTimeout(url: string, options: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

interface CashItem {
  cash_item_label: string | null;
  date_option_expire: string | null;
  cash_item_description?: string | null;
}

/** 혈맹의 반지 — 「사냥 시 20%의 혈맹 보너스 경험치」.
 *  ⚠️ 같은 설명문에 「1인 추가 착용 시 25% 보너스 경험치」처럼 숫자가 넷 더 붙어 있다.
 *     조사 '의'와 '혈맹'이 함께 붙은 첫 문장만 이 패턴에 걸리므로 파티원 수에 안 휘둘린다.
 *     (파티 상황을 알 수 없으니 본인 착용분만 센다.) */
const BLOOD_RING_EXP = /(\d+(?:\.\d+)?)\s*%의 혈맹 보너스 경험치/;
/** EXP 부스트 링 — 「효과를 받아 30% 추가 경험치를 획득한다」. 일반 15% / MVP 블랙 30%. */
const BOOST_RING_EXP = /효과를 받아\s*(\d+(?:\.\d+)?)\s*%\s*추가 경험치/;

/** 착용 중인 캐시 장비 설명문에서 경험치 %를 읽는다.
 *  혈반·부스트링은 둘 다 한 개만 착용되므로 최대 한 건이지만, 만에 하나 둘이 잡히면 큰 쪽을 쓴다. */
function parseRingExp(items: CashItem[], re: RegExp): number {
  let best = 0;
  for (const it of items) {
    const m = String(it.cash_item_description ?? '').match(re);
    if (m) best = Math.max(best, parseFloat(m[1]));
  }
  return best;
}

/** 능력치 유효 기간이 남아 있는지.
 *  마스터라벨의 능력치는 항상 기간제라, 만료일을 확인할 수 없으면(null·파싱 실패) 인정하지 않는다.
 *  "유효 기간이 남은 것만" 세야 하므로 판정 불가는 제외하는 쪽(fail-closed)이 맞다. */
function optionAlive(dateOptionExpire: string | null): boolean {
  if (!dateOptionExpire) return false;
  const t = Date.parse(dateOptionExpire);
  return !Number.isNaN(t) && t > Date.now();
}

/** 마스터라벨 개수.
 *  아이템명은 코디마다 달라서(예: "심연의 계율") cash_item_label로 판정한다.
 *  마스터라벨 플러스는 "능력치 유효 기간이 만료되지 않은" 것만 인정하므로 만료분은 제외. */
function countMasterLabel(items: CashItem[]): number {
  const n = items.filter(it => it.cash_item_label === '마스터라벨' && optionAlive(it.date_option_expire)).length;
  return Math.min(n, MASTER_LABEL_MAX);
}

export async function GET(req: NextRequest) {
  const ocid = req.nextUrl.searchParams.get('ocid');
  if (!ocid) return NextResponse.json({ error: 'ocid가 필요합니다' }, { status: 400 });

  const apiKey = process.env.NEXON_API_KEY;
  if (!apiKey) return NextResponse.json({ error: 'API 키가 설정되지 않았습니다' }, { status: 500 });

  try {
    const res = await fetchWithTimeout(
      `https://open.api.nexon.com/maplestory/v1/character/cashitem-equipment?ocid=${encodeURIComponent(ocid)}`,
      { headers: { 'x-nxopen-api-key': apiKey }, next: { revalidate: 60 } }
    );

    if (!res.ok) {
      return NextResponse.json({ error: `Nexon API 오류 (${res.status})` }, { status: res.status });
    }

    const data = await res.json();
    // 월드 공유 마스터라벨 슬롯이 켜져 있으면(flag '1') 캐릭터 착용분 대신 월드 슬롯을 센다.
    // 월드 슬롯은 같은 월드의 모든 캐릭터가 공유하므로 캐릭터별 착용분은 효력이 없다.
    // flag가 null인 경우(갱신 전 캐릭터)도 '0'으로 보고 기존처럼 착용분을 센다.
    const worldShare = String(data.world_share_master_label_activate_flag ?? '0') === '1';
    const items: CashItem[] = (worldShare ? data.world_share_master_label_base : data.cash_item_equipment_base) ?? [];

    // 혈반·부스트링은 프리셋에 못 넣고 base에만 들어가므로 월드 공유 분기와 무관하게 base를 본다
    const base: CashItem[] = data.cash_item_equipment_base ?? [];
    return NextResponse.json({
      masterLabelCount: countMasterLabel(items),
      bloodRingExpBonus: parseRingExp(base, BLOOD_RING_EXP),
      boostRingExpBonus: parseRingExp(base, BOOST_RING_EXP),
    });
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      return NextResponse.json({ error: 'API 응답 시간이 초과됐습니다' }, { status: 504 });
    }
    return NextResponse.json({ error: '네트워크 오류가 발생했습니다' }, { status: 500 });
  }
}
