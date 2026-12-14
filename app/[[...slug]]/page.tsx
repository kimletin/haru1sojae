import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import PageClient from './PageClient';
import { routeTitle, ROUTE_DESCRIPTIONS } from '@/data/routeMeta';
import { CONTENT_KEYS } from '@/data/contentMenu';

// 탭 주소. '이벤트/컨텐츠'(cont)만 하위 경로 /cont/<메뉴 키>를 추가로 허용한다.
const TAB_SLUGS = ['table', 'cont', 'exp', 'hunt', 'info', 'privacy'];

/** 서버에서 주소의 유효성을 본다. 없는 주소는 진짜 404(HTTP 404 + app/not-found.tsx)로 보낸다.
 *  ⚠️ 예전엔 모든 경로가 200을 반환하고 PageClient가 404 화면을 그렸다. 그러면 크롤러는
 *     "정상 페이지"로 보고(소프트 404), 그 화면에도 광고가 붙어 애드센스 정책에 걸린다.
 *  아래 dynamicParams=false가 프로덕션에선 먼저 걸러 내므로 여기까지 오지 않지만,
 *  판정 기준이 generateStaticParams와 같은 곳(TAB_SLUGS·CONTENT_KEYS)에서 나와 어긋날 일이 없고
 *  개발 서버에서는 그대로 쓰이므로 남겨 둔다. */
function isValidRoute(slug?: string[]): boolean {
  if (!slug || slug.length === 0) return true;         // 홈
  if (!TAB_SLUGS.includes(slug[0])) return false;
  if (slug.length === 1) return true;
  if (slug.length === 2 && slug[0] === 'cont') return CONTENT_KEYS.includes(slug[1]);
  return false;
}

/** 유효한 주소 13개를 빌드 때 전부 미리 만든다 — 홈 1 + 탭 6 + /cont/<키> 6.
 *
 *  ⚠️ 왜 하나
 *     PageClient가 mount 전까지 빈 <div> 하나만 반환하므로(그 파일의 `if (!mounted)` 참고),
 *     이 페이지의 SSR 결과는 주소마다 고정된 한 줄이다. 그런데도 페이지뷰마다 서버 함수가
 *     돌면서 Fluid Active CPU를 썼다. 주소가 유한하니 빌드 때 찍어 두면 그 비용이 0이 된다.
 *     (서버 경로에 headers()·cookies()·searchParams 같은 요청 시점 의존이 하나도 없어서
 *      빌드 때 그리나 요청 때 그리나 결과가 같다 — 그래서 안전하게 정적화할 수 있다.)
 *
 *  메뉴가 늘면 TAB_SLUGS·CONTENT_KEYS에서 그대로 따라오므로 여기는 고칠 일이 없다. */
export function generateStaticParams() {
  return [
    { slug: [] },                                       // 홈
    ...TAB_SLUGS.map(tab => ({ slug: [tab] })),         // /table · /cont · /exp · /hunt · /info · /privacy
    ...CONTENT_KEYS.map(key => ({ slug: ['cont', key] })), // /cont/<메뉴 키>
  ];
}

/** 위 목록에 없는 주소는 서버 함수를 거치지 않고 바로 404.
 *  isValidRoute가 하던 일을 라우팅 단계가 대신한다(소프트 404 방지 효과는 그대로). */
export const dynamicParams = false;

// 제목·설명은 data/routeMeta.ts가 단일 출처다 — PageClient의 document.title도 같은 값을 쓴다.
// (사유는 그 파일 머리말 참고: 서버/클라 제목을 나누면 구글이 클라 값을 읽어 키워드가 지워진다)
export async function generateMetadata(
  { params }: { params: Promise<{ slug?: string[] }> }
): Promise<Metadata> {
  const { slug } = await params;
  const key = slug?.[0];
  // /cont/<키>처럼 하위 경로도 각각 고유 주소라 그대로 canonical로 쓴다
  const path = slug?.length ? '/' + slug.join('/') : '/';

  const title = routeTitle(key);
  const description = key ? ROUTE_DESCRIPTIONS[key] : undefined;

  return {
    ...(title ? { title } : {}),
    ...(description ? { description } : {}),
    alternates: { canonical: path },
  };
}

export default async function Page(
  { params }: { params: Promise<{ slug?: string[] }> }
) {
  const { slug } = await params;
  if (!isValidRoute(slug)) notFound();
  return <PageClient />;
}
