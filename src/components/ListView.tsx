import { promotionFields, own, SALE_KINDS, PERIOD_FILTERS } from "@/lib/promotion-fields";
import Link from "next/link";
import { Suspense } from "react";
import { Flame, Clock, FilePlus, ChevronDown, TrendingUp } from "lucide-react";
import { PAGE_SIZE, SERVICE_FIELDS, SERVICE_PRICE_FILTERS, GENERAL_SERVICE_FIELDS, isGeneralServiceField, isIndependentService, isServiceCategory, type CategorySlug } from "@/lib/constants";
import { buildHref, type ListParams } from "@/lib/listing";
import { getPopularPosts, isPostPublic } from "@/lib/queries";
import { PROMOTION_WRITING_GUIDE_ID } from "@/lib/promotion-writing-guide";
import { store } from "@/lib/store";
import { readWithin, optionalRead } from "@/lib/public-read";
import { cn } from "@/lib/utils";
import { EmptyState } from "./EmptyState";
import { Pagination } from "./Pagination";
import { PostCard } from "./PostCard";
import { RegionSelect } from "./RegionSelect";
import { SERVICE_GUIDES } from "@/data/service-guides";
import { ServiceGuideCards } from "./ServiceGuideCards";

interface Props {
  basePath: string;
  params: ListParams;
  heading: React.ReactNode;
  description?: string;
  category?: CategorySlug;
  /** 혜택 필터 (event/discount/coupon/free/gift 또는 any) */
  benefit?: string;
  /** 제목 아래에 넣을 추가 영역 (탭 등) */
  top?: React.ReactNode;
  ranking?: React.ReactNode;
  /** 지역 정보가 있는 글만 보여주기 (지역별 페이지) */
  onlyWithRegion?: boolean;
  /** 검색어 (검색 페이지) */
  query?: string;
  /** URL 에 항상 유지할 파라미터 */
  keepParams?: Record<string, string | undefined>;
  showRegionFilter?: boolean;
  emptyTitle?: string;
  showWritingGuide?: boolean;
}

export async function ListView({
  basePath,
  params,
  heading,
  description,
  category,
  benefit,
  top,
  ranking,
  onlyWithRegion,
  query,
  keepParams = {},
  showRegionFilter = true,
  emptyTitle,
  showWritingGuide = false,
}: Props) {
  const isService = category === "services";
  const fields = promotionFields(category);
  const field = own(fields,params.field) ? params.field : undefined;
  const sale = category === "products" ? params.sale : undefined;
  const hasPriceFilter = isServiceCategory(category);
  const [result, guide] = await Promise.all([
    readWithin("posts.list", () => store.listPosts({
      publicOnly: true,
      excludeIds: showWritingGuide ? [PROMOTION_WRITING_GUIDE_ID] : undefined,
      category,
      service: isService ? params.service : undefined,
      priceFilter: hasPriceFilter ? params.price : undefined,
      promotionField: field, saleKind: sale, period: params.period,
      benefit,
      q: query,
      region: params.region,
      hasRegion: onlyWithRegion,
      sort: params.sort,
      popularMode: params.sort === "popular" ? "score" : undefined,
      page: params.page,
      pageSize: PAGE_SIZE,
    })),
    showWritingGuide ? optionalRead("posts.guide", () => store.getPost(PROMOTION_WRITING_GUIDE_ID), null) : null,
  ]);
  const publicGuide = guide && isPostPublic(guide) ? guide : null;
  // 기존 홍보글의 순서와 페이지별 노출 수를 보존합니다.
  const items = publicGuide && params.page === 1 ? [...result.items.slice(0, 1), publicGuide, ...result.items.slice(1)] : result.items;
  const total = result.total + Number(Boolean(publicGuide));
  const totalPages = Math.max(1, Math.ceil(result.total / PAGE_SIZE));

  const href = (patch: Record<string, string | number | undefined>) =>
    buildHref(basePath, {
      ...keepParams,
      sort: params.sort === "latest" ? undefined : params.sort,
      region: params.region,
      service: isService ? params.service : undefined,
      price: hasPriceFilter ? params.price : undefined,
      field, sale, period: params.period,
      ...patch,
    });

  const tab = (active: boolean) =>
    cn(
      "inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition",
      active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-2 hover:border-[#c9ced9]",
    );

  const filterOption = (active: boolean) =>
    cn("block rounded-md px-3 py-2 text-sm leading-5 hover:bg-soft focus-visible:outline focus-visible:outline-2", active ? "bg-soft font-bold text-ink" : "text-ink-2");

  // 결과가 없을 때 사이트가 끊겨 보이지 않도록 인기 홍보를 대신 보여줍니다.
  const fallback = total === 0 && params.sort !== "weekly" ? (await optionalRead("posts.fallback", () => getPopularPosts(5), [])).filter((p) => !category || p.category !== category).slice(0, 5) : [];

  return (
    <div className="wrap py-6 sm:py-8">
      <div className="mb-5 flex flex-col gap-1">
        <h1 className="text-[24px] font-black tracking-[-0.045em] sm:text-[28px]">{heading}</h1>
        {description && <p className="text-[14.5px] text-muted">{description}</p>}
      </div>

      {hasPriceFilter && (
        <section className="mb-4 grid grid-cols-2 gap-2 sm:flex sm:gap-3" aria-label="서비스 분야 및 요금 필터">
          {isService && (
            <details key={`service-${params.service ?? "all"}`} className="group relative min-w-0 sm:w-56">
              <summary className="flex h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-ink-2 [&::-webkit-details-marker]:hidden">
                <span className="truncate">{params.service ? SERVICE_FIELDS[params.service].name : "전체 서비스"}</span>
                <ChevronDown size={16} aria-hidden className="shrink-0 text-muted transition-transform group-open:rotate-180" />
              </summary>
              <div className="absolute left-0 top-full z-20 mt-1 max-h-72 w-full min-w-[10rem] overflow-y-auto rounded-lg border border-line bg-white p-1 shadow-lg">
                <Link href={href({ service: undefined, page: undefined })} aria-current={!params.service ? "true" : undefined} className={filterOption(!params.service)}>전체 서비스</Link>
                {GENERAL_SERVICE_FIELDS.map(slug => (
                  <Link key={slug} href={href({ service: slug, page: undefined })} aria-current={params.service === slug ? "true" : undefined} className={filterOption(params.service === slug)}>{SERVICE_FIELDS[slug].name}</Link>
                ))}
                {params.service === "psychology" && <Link href={href({ service: "psychology", page: undefined })} aria-current="true" className={filterOption(true)}>기존 심리·상담</Link>}
              </div>
            </details>
          )}
          <details key={`price-${params.price ?? "all"}`} className="group relative min-w-0 sm:w-56">
            <summary className="flex h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-lg border border-line bg-white px-3 text-sm font-semibold text-ink-2 [&::-webkit-details-marker]:hidden">
              <span className="truncate">{params.price ? SERVICE_PRICE_FILTERS[params.price] : "전체 요금"}</span>
              <ChevronDown size={16} aria-hidden className="shrink-0 text-muted transition-transform group-open:rotate-180" />
            </summary>
            <div className="absolute right-0 top-full z-20 mt-1 max-h-72 w-full min-w-[10rem] overflow-y-auto rounded-lg border border-line bg-white p-1 shadow-lg">
              <Link href={href({ price: undefined, page: undefined })} aria-current={!params.price ? "true" : undefined} className={filterOption(!params.price)}>전체 요금</Link>
              {Object.entries(SERVICE_PRICE_FILTERS).map(([slug, label]) => (
                <Link key={slug} href={href({ price: slug, page: undefined })} aria-current={params.price === slug ? "true" : undefined} className={filterOption(params.price === slug)}>{label}</Link>
              ))}
            </div>
          </details>
        </section>
      )}
      <section className="mb-4 flex flex-wrap items-center gap-2" aria-label="홍보 유형 및 기간 필터">
        {Object.keys(fields).length > 0 && <details key={field ?? "field-all"} className="group relative"><summary className="flex cursor-pointer list-none items-center gap-1 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold">{field ? fields[field] : "하위 분류 전체"}<ChevronDown size={14}/></summary><div className="absolute left-0 top-full z-20 mt-1 min-w-40 rounded-lg border border-line bg-white p-1 shadow-lg"><Link className={filterOption(!field)} href={href({field:undefined,page:undefined})}>전체</Link>{Object.entries(fields).map(([value,label])=><Link key={value} className={filterOption(field===value)} href={href({field:value,page:undefined})}>{label}</Link>)}</div></details>}
        {category === "products" && <details key={sale ?? "sale-all"} className="group relative"><summary className="flex cursor-pointer list-none items-center gap-1 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold">{sale && own(SALE_KINDS,sale) ? SALE_KINDS[sale as keyof typeof SALE_KINDS] : "판매 유형 전체"}<ChevronDown size={14}/></summary><div className="absolute left-0 top-full z-20 mt-1 min-w-36 rounded-lg border border-line bg-white p-1 shadow-lg"><Link className={filterOption(!sale)} href={href({sale:undefined,page:undefined})}>전체</Link>{Object.entries(SALE_KINDS).map(([value,label])=><Link key={value} className={filterOption(sale===value)} href={href({sale:value,page:undefined})}>{label}</Link>)}</div></details>}
        <details key={params.period ?? "period-all"} className="group relative"><summary className="flex cursor-pointer list-none items-center gap-1 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold">{params.period ? PERIOD_FILTERS[params.period] : "진행 기간 전체"}<ChevronDown size={14}/></summary><div className="absolute left-0 top-full z-20 mt-1 min-w-36 rounded-lg border border-line bg-white p-1 shadow-lg"><Link className={filterOption(!params.period)} href={href({period:undefined,page:undefined})}>전체</Link>{Object.entries(PERIOD_FILTERS).map(([value,label])=><Link key={value} className={filterOption(params.period===value)} href={href({period:value,page:undefined})}>{label}</Link>)}</div></details>
      </section>
      {!ranking && top}
      <div className={ranking ? "grid min-w-0 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_280px]" : undefined}>
        {ranking && <aside className="min-w-0 lg:sticky lg:top-24 order-2 lg:col-start-2 lg:row-start-1 lg:row-span-2">{ranking}</aside>}
        {ranking && top && <div className="order-3 lg:col-start-1 lg:row-start-1">{top}</div>}
        <div className={ranking ? "order-1 min-w-0 lg:col-start-1" : undefined}>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={href({ sort: undefined, page: undefined })} className={tab(params.sort === "latest")}>
            <Clock size={15} aria-hidden /> 최신순
          </Link>
          <Link href={href({ sort: "published", page: undefined })} className={tab(params.sort === "published")}>
            <FilePlus size={15} aria-hidden /> 신규 등록순
          </Link>
          <Link href={href({ sort: "popular", page: undefined })} className={tab(params.sort === "popular")}>
            <Flame size={15} aria-hidden /> 누적 인기순
          </Link>
          <Link href={href({ sort: "weekly", page: undefined })} className={tab(params.sort === "weekly")} aria-current={params.sort === "weekly" ? "page" : undefined} prefetch={false}>
            <TrendingUp size={15} aria-hidden /> 7일 인기순
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted">
            총 <b className="font-bold text-ink">{total.toLocaleString()}</b>개
          </span>
          {showRegionFilter && (
            <Suspense fallback={null}>
              <RegionSelect value={params.region} />
            </Suspense>
          )}
        </div>
      </div>

      {params.sort === "weekly" && <p className="mb-3 text-xs text-muted">최근 7일 동안 유효 조회·클릭이 발생한 홍보글만 표시합니다. (클릭 1회 = 조회 3회)</p>}
      {hasPriceFilter && params.page === 1 && <ServiceGuideCards guides={isIndependentService(category) ? SERVICE_GUIDES.filter(g => g.field === category) : params.service === "psychology" ? SERVICE_GUIDES.filter(g => g.field === "psych-test" || g.field === "counseling") : params.service ? SERVICE_GUIDES.filter(g => g.field === params.service) : SERVICE_GUIDES.filter(g => isGeneralServiceField(g.field))} heading={isIndependentService(category) ? `${SERVICE_FIELDS[category].name} 이용 가이드` : params.service ? `${SERVICE_FIELDS[params.service].name} 이용 가이드` : "전문 서비스 이용 가이드"} />}
      {total === 0 ? (
        <>
          <EmptyState
            title={params.sort === "weekly" ? "최근 7일간 반응이 있는 홍보글이 없어요" : emptyTitle ?? (query ? `'${query}'에 대한 홍보글이 없어요` : "아직 등록된 홍보글이 없어요")}
            description={params.sort === "weekly" ? "누적 인기순이나 최신순에서 더 많은 홍보글을 확인해 보세요." : query ? "다른 검색어를 입력하거나, 직접 홍보글을 올려보세요." : "첫 번째 홍보글의 주인공이 되어보세요."}
          />
          {fallback.length > 0 && (
            <section className="mt-10" aria-label="다른 인기 홍보">
              <h2 className="mb-3 text-lg font-extrabold tracking-[-0.03em]">이런 홍보는 어때요?</h2>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {fallback.map((p) => (
                  <li key={p.id}>
                    <PostCard post={p} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <>
          <ul className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4", ranking ? "lg:grid-cols-3 xl:grid-cols-4" : "lg:grid-cols-4 xl:grid-cols-5")}>
            {items.map((p, i) => (
              <li key={p.id}>
                <PostCard post={p} eager={i < 5} />
              </li>
            ))}
          </ul>
          <Pagination page={params.page} totalPages={totalPages} hrefFor={(n) => href({ page: n > 1 ? n : undefined })} />
        </>
      )}
        </div>
      </div>
    </div>
  );
}
