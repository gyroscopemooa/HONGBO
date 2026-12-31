import type { Metadata } from "next";
import { Suspense } from "react";
import { ExclusiveStrip } from "@/components/ExclusiveStrip";
import { HomeBrags } from "@/components/HomeBrags";
import { TopAds } from "@/components/TopAds";
import { ListView } from "@/components/ListView";
import { buildHref, parseListParams, type SearchParams } from "@/lib/listing";

type Props = { searchParams: Promise<SearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const p = parseListParams(await searchParams);
  const title = p.sort === "weekly" ? "최근 7일 인기 홍보글" : p.sort === "popular" ? "누적 인기 홍보글" : p.sort === "published" ? "최신 홍보글" : "전체 홍보글";
  return {
    title,
    description: "앱, 웹사이트, 서비스, 가게, 상품, 콘텐츠까지 — 무료 홍보 사이트 더홍보에 올라온 모든 홍보글을 한곳에서 둘러보세요.",
    alternates: {
      canonical: buildHref("/posts", { sort: p.sort === "latest" ? undefined : p.sort, region: p.region, period: p.period, page: p.page > 1 ? p.page : undefined }),
    },
  };
}

export default async function PostsPage({ searchParams }: Props) {
  const params = parseListParams(await searchParams);
  const heading = params.sort === "weekly" ? "최근 7일 인기 홍보글" : params.sort === "popular" ? "누적 인기 홍보글" : params.sort === "published" ? "최신 홍보글" : "전체 홍보글";
  const list = (
    <ListView
      basePath="/posts"
      params={params}
      heading={heading}
      showWritingGuide={params.sort === "latest" && !params.region && !params.period && !params.q}
      description="앱·사이트·가게·상품·서비스… 모든 홍보를 한곳에서 둘러보세요."
      top={
        params.page === 1 && params.sort === "latest" ? (
          <>
            <Suspense fallback={null}><TopAds /></Suspense>
            <Suspense fallback={null}><ExclusiveStrip /></Suspense>
          </>
        ) : undefined
      }
    />
  );
  return (
    <>
      {params.page === 1 && params.sort === "latest" && !params.q && <Suspense fallback={null}><HomeBrags /></Suspense>}
      {list}
    </>
  );
}
