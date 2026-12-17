import { freeAdTrialEnabled } from "@/lib/free-ad-trial";
import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Flame, Siren } from "lucide-react";
import { AdBanner } from "@/components/AdBanner";
import { BannerPlaceholder, BannerSlider } from "@/components/BannerSlider";
import { Carousel } from "@/components/Carousel";
import { ExclusiveStrip } from "@/components/ExclusiveStrip";
import { CategoryTiles } from "@/components/CategoryTiles";
import { CommunityLatest } from "@/components/CommunityLatest";
import { FeatureRequestBanner } from "@/components/FeatureRequestBanner";
import { Infl09Banner } from "@/components/Infl09Banner";
import { Hero } from "@/components/Hero";
import { HOME_FAQ, HomeFaq } from "@/components/HomeFaq";
import { NoticeList } from "@/components/NoticeList";
import { PostCard } from "@/components/PostCard";
import { PostRow } from "@/components/PostRow";
import { PREMIUM_MIN_SHOWN, PremiumGrid } from "@/components/PremiumGrid";
import { PromoBanner } from "@/components/PromoBanner";
import { HomeBoards } from "@/components/HomeBoards";
import { RankList } from "@/components/RankList";
import { AD_PRICES, selectWideBannerAds, shuffle, won } from "@/lib/ads";
import { listHeroAds } from "@/lib/hero-ad-store";
import type { HeroAdView } from "@/components/HeroAdSlide";
import { infl09ApplyUrl } from "@/lib/infl09";
import { SITE, SERVICE_FIELDS, GENERAL_SERVICE_FIELDS, INDEPENDENT_SERVICE_CATEGORIES, serviceFieldHref } from "@/lib/constants";
import { SERVICE_GUIDES } from "@/data/service-guides";
import { listCommunity } from "@/lib/community-store";
import { listMeetup } from "@/lib/meetup-store";
import { getHomeData, timedPublicCache } from "@/lib/queries";
import { isHeroLive } from "@/lib/hero-ads";
import { listReviews } from "@/lib/review-store";
import { siteUrl } from "@/lib/utils";
import { edgePublicCache } from "@/lib/edge-public-cache";

export const metadata: Metadata = {
  title: { absolute: SITE.seoTitle },
  description: SITE.description,
  alternates: { canonical: "/" },
};

// Only fields already rendered in the public homepage preview are shared.
async function loadHomeReviews() {
  const { items } = await listReviews({ pageSize: 5, includeTotal: false });
  return items.map(({ id, category, targetName, rating, title, nickname, createdAt }) =>
    ({ id, category, targetName, rating, title, nickname, createdAt }));
}
async function loadHomeCommunity() {
  const { items } = await listCommunity({ pageSize: 5, includeTotal: false });
  return items.map(({ id, topic, title, publishedAt, createdAt }) =>
    ({ id, topic, title, publishedAt, createdAt }));
}
async function loadHomeMeetups() {
  const { items } = await listMeetup({ pageSize: 5, includeTotal: false });
  return items.map(({ id, title, body, nickname, createdAt }) => ({ id, title, body, nickname, createdAt }));
}
const homeReviews = timedPublicCache(5 * 60_000, loadHomeReviews);
const homeCommunity = timedPublicCache(5 * 60_000, loadHomeCommunity);
const homeMeetups = timedPublicCache(5 * 60_000, loadHomeMeetups);
const homeHeroAds = timedPublicCache(45_000, () => listHeroAds({ liveOnly: true }));

export default async function HomePage() {
  // 홈 핵심 데이터와 하단 게시판을 동시에 불러옵니다.
  const [{ popular, weekly, latest, published, sideBanners, stripBanners, notices, premium, adBanners, pinnedBanner, latestPinned, exclusive }, reviewBoard, communityBoard, meetupBoard, heroAdRows] = await Promise.all([
    getHomeData(),
    edgePublicCache("home-reviews-preview-v1", 300, loadHomeReviews, homeReviews.get).catch(() => []),
    edgePublicCache("home-community-preview-v1", 300, loadHomeCommunity, homeCommunity.get).catch(() => []),
    edgePublicCache("home-meetups-preview-v1", 300, loadHomeMeetups, homeMeetups.get).catch(() => []),
    // 슬라이드 광고 테이블이 아직 없어도 홈은 정상 표시합니다.
    homeHeroAds.get().catch(() => []),
  ]);
  // 홈 슬라이드도 요청마다 섞어 고객 광고마다 첫 노출 기회를 동일하게 부여합니다.
  const heroAds: HeroAdView[] = shuffle(heroAdRows.filter(a => isHeroLive(a))).map((a) => ({
    id: a.id,
    designMode: a.designMode,
    title: a.title,
    subtitle: a.subtitle,
    buttonText: a.buttonText,
    theme: a.theme,
    imageUrl: a.imageUrl,
    linkMode: a.linkMode,
    linkUrl: a.linkUrl,
  }));

  // 추천 영역(앞 3자리)에 나온 글은 배너에서 제외하고, 배너 자리가 남으면 최신 글로 채웁니다.
  const premiumAds = [...premium.filter(p => p.adPinned), ...shuffle(premium.filter(p => !p.adPinned))];
  // 최신 글로 비는 자리를 채울 때는 "다시 홍보하기(끌어올리기)"로 위로 올라온 글은 제외하고, 새로 등록한 글만 씁니다.
  const fresh = published.filter((p) => Math.abs(new Date(p.bumpedAt).getTime() - new Date(p.publishedAt).getTime()) < 60_000);
  const premiumFill = fresh.filter((p) => !premiumAds.some((a) => a.id === p.id)).slice(0, Math.max(0, PREMIUM_MIN_SHOWN - premiumAds.length));
  const used = new Set([...premiumAds, ...premiumFill].map((p) => p.id));
  // 캐시된 DB 결과를 그대로 사용하지 않고 요청마다 노출 순서를 다시 결정합니다.
  const { bannerAds, freeCount } = selectWideBannerAds(
    adBanners.items, pinnedBanner, adBanners.paid.capacity, adBanners.free.capacity,
  );
  const bannerFill = fresh
    .filter((p) => p.primaryImageUrl && !used.has(p.id) && !bannerAds.some((a) => a.post.id === p.id))
    .slice(0, adBanners.free.capacity - freeCount);
  const freeTrial = freeAdTrialEnabled();
  const bannerFullMessage = (freeTrial ? adBanners.free : adBanners.paid).fullMessage;
  const bannerCount = bannerAds.length + bannerFill.length + 1;
  const bannerApplicationLabel = bannerFullMessage ? "와이드 배너 만석 안내" : "와이드 배너 광고 신청";

  const infl09Url = infl09ApplyUrl();
  const base = siteUrl();
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      "@id": `${base}/#website`,
      name: SITE.name,
      alternateName: ["thehongbo", "더홍보 무료 홍보 사이트", "무료홍보사이트 더홍보"],
      url: base,
      description: SITE.description,
      inLanguage: "ko-KR",
      publisher: { "@id": `${base}/#organization` },
      potentialAction: {
        "@type": "SearchAction",
        target: `${base}/search?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      "@id": `${base}/#organization`,
      name: SITE.name,
      url: base,
      logo: `${base}/og.png`,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: HOME_FAQ.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <h1 className="sr-only">{SITE.name} - 앱·사이트·가게·상품을 마음껏 무료로 홍보하는 홍보 사이트</h1>
      <section aria-label="배너" className="wrap pt-5 sm:pt-7">
        <BannerSlider
          count={bannerCount}
          label="추천 배너"
          labels={[
            ...bannerAds.map(({ post, creative }) => (creative?.title || post.title)),
            ...bannerFill.map((p) => p.title),
            bannerApplicationLabel,
          ]}
        >
          {bannerAds.map(({ post, creative }) => (
            <li key={`ad-${post.id}`} className="w-full shrink-0 snap-center">
              <AdBanner post={post} creative={creative} />
            </li>
          ))}
          {bannerFill.map((p) => (
            <li key={`new-${p.id}`} className="w-full shrink-0 snap-center">
              <AdBanner post={p} ad={false} />
            </li>
          ))}
          <li className="w-full shrink-0 snap-center">
            <BannerPlaceholder
              title={bannerApplicationLabel}
              description={bannerFullMessage ?? (freeTrial ? "계정당 1회 · 7일 무료 체험" : `주 ${won(AD_PRICES.banner.week)} · 월 ${won(AD_PRICES.banner.month)}`)}
            />
          </li>
        </BannerSlider>
      </section>

      <PremiumGrid ads={premiumAds} fill={fresh} />

      <div className="mt-8 sm:mt-10">
        <Hero ads={heroAds} infl09={{ url: infl09Url, preview: !infl09Url && process.env.NODE_ENV !== "production" }} />
      </div>
      <CategoryTiles />
      <section className="wrap pb-5" aria-label="전문 서비스 바로가기">
        <details className="rounded-xl border border-line bg-white p-3 sm:px-4">
          <summary className="cursor-pointer text-sm font-extrabold">전문 서비스 찾기 · 이용 가이드</summary><div className="mt-3 flex justify-end"><Link href="/category/services" className="text-sm font-semibold text-brand">서비스 전체보기</Link></div>
          <div className="flex flex-wrap gap-2">{[...INDEPENDENT_SERVICE_CATEGORIES, ...GENERAL_SERVICE_FIELDS].map(slug => <Link key={slug} href={serviceFieldHref(slug)} className="rounded-full border border-line px-3 py-2 text-sm font-semibold hover:border-brand hover:text-brand">{SERVICE_FIELDS[slug].name}</Link>)}</div>
          <div className="mt-4 border-t border-line pt-3"><div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-sm font-bold">새로운 서비스 이용 가이드</h3><Link href="/service-guides" className="shrink-0 text-sm font-semibold text-brand">전체 {SERVICE_GUIDES.length}개 보기</Link></div>
          <ul className="grid gap-1 sm:grid-cols-2">{SERVICE_GUIDES.filter(g => ["snap-photo", "travel-snap", "psychological-test", "counseling"].includes(g.slug)).map(g => <li key={g.slug}><Link href={`/service-guides/${g.slug}`} className="block rounded-lg px-1 py-2 text-sm font-medium hover:bg-soft hover:text-brand">{g.title}</Link></li>)}</ul></div>
        </details>
      </section>
      <div className="wrap pb-5"><CommunityLatest limit={2} /></div>
      <div className="wrap my-5">
        <Link href="/play" className="flex items-center justify-between gap-4 rounded-2xl border border-[#d2e3fc] bg-[#eaf3ff] px-5 py-5 sm:px-7">
          <div><span className="text-xs font-bold text-[#4772a9]">더홍보의 새로운 나들이 공간</span><h2 className="mt-1 text-xl font-black text-[#1762e8]">잘 쉬고, 잘 놀고. 우리, 놀러가자.</h2><p className="mt-1 text-sm text-[#4d6d96]">데이트 · 가족 나들이 · 축제 · 테마파크 · 숙소</p></div>
          <span className="shrink-0 text-2xl text-[#1762e8]" aria-hidden>↗</span>
        </Link>
      </div>

      <Carousel title="누적 인기 홍보" icon={<Flame className="text-brand" size={22} fill="currentColor" aria-hidden />} moreHref="/posts?sort=popular">
        {popular.slice(0, 12).map((p, i) => (
          <li key={p.id}>
            <PostCard post={p} eager={i < 6} rank={i + 1} />
          </li>
        ))}
      </Carousel>

      {stripBanners.length > 0 && (
        <section aria-label="추천 배너" className="wrap pb-2 pt-2">
          <ul className="grid gap-3 sm:grid-cols-3">
            {stripBanners.slice(0, 3).map((b) => (
              <li key={b.id}>
                <PromoBanner banner={b} className="h-full" />
              </li>
            ))}
          </ul>
        </section>
      )}

      <ExclusiveStrip wrap data={exclusive} />

      <section aria-label="전체 홍보글" className="wrap pt-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[22px] font-extrabold tracking-[-0.04em]">
            <Siren size={22} className="text-brand" aria-hidden /> 전체 홍보글
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-[13.5px] font-semibold">
            <Link href="/posts?sort=latest" className="rounded-full bg-ink px-3.5 py-1.5 text-white">
              최신순
            </Link>
            <Link href="/posts?sort=popular" className="rounded-full border border-line bg-white px-3.5 py-1.5 text-ink-2 hover:text-brand">
              누적 인기순
            </Link>
            <Link href="/posts?sort=weekly" prefetch={false} className="rounded-full border border-line bg-white px-3.5 py-1.5 text-ink-2 hover:text-brand">
              7일 인기순
            </Link>
          </div>
        </div>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
          {latest.map((p, i) => (
            <li key={p.id}>
              <PostCard post={p} eager={i < 5} />
            </li>
          ))}
        </ul>
        <Link href="/posts?sort=latest" className="btn btn-outline mt-4 w-full">
          전체 홍보글 더보기 <ChevronRight size={15} aria-hidden />
        </Link>
      </section>

      <div className="wrap grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-5 pt-6 lg:grid-cols-[minmax(0,1fr)_270px_290px]">
        <section aria-label="최신 홍보글" className="min-w-0 rounded-2xl border border-line bg-white p-3 shadow-card sm:p-4">
          <div className="mb-1.5 flex items-center justify-between px-1.5 pt-1">
            <h2 className="flex items-center gap-2 text-[19px] font-extrabold tracking-[-0.04em]">
              <Siren size={20} className="text-brand" aria-hidden /> 최신 홍보글
            </h2>
            <Link href="/posts?sort=published" className="inline-flex items-center text-[13.5px] font-medium text-muted hover:text-brand">
              더보기 <ChevronRight size={15} aria-hidden />
            </Link>
          </div>
          <div className="divide-y divide-line/60">
            {(latestPinned
              ? [published[0], latestPinned, ...published.slice(1).filter((p) => p.id !== latestPinned.id)].filter(Boolean).slice(0, 11)
              : published.slice(0, 11)
            ).map((p) => (
              <PostRow key={p.id} post={p} hideTime={p.id === latestPinned?.id} />
            ))}
          </div>
        </section>

        <RankList posts={weekly ?? []} title="최근 7일 인기글" limit={22} moreHref="/posts?sort=weekly" emptyMessage={weekly === null ? "인기글을 불러오지 못했어요." : "최근 7일간 반응이 있는 글이 없어요."} />

        <aside aria-label="사이드" className="min-w-0 space-y-4">
          {sideBanners[0] && <PromoBanner banner={sideBanners[0]} className="min-h-[132px]" />}
          <NoticeList notices={notices} />
          {sideBanners[1] && <PromoBanner banner={sideBanners[1]} className="min-h-[104px]" />}
          <Infl09Banner />
          <FeatureRequestBanner />
        </aside>
      </div>

      <HomeBoards reviews={reviewBoard} community={communityBoard} meetup={meetupBoard} />

      <div className="wrap pt-5"><CommunityLatest limit={5} title="회원 커뮤니티 최신글" /></div>

      <HomeFaq />
    </>
  );
}
