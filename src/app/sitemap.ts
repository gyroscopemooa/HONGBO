import { PLAY_REGIONS } from "@/data/play-regions";
import type { MetadataRoute } from "next";
import { BENEFIT_PAGES, CATEGORIES } from "@/lib/constants";
import { store } from "@/lib/store";
import { siteUrl } from "@/lib/utils";
import { listCommunity } from "@/lib/community-store";
import { PLAY_PLACES } from "@/data/play";
import { SERVICE_GUIDES } from "@/data/service-guides";
import { GENERAL_SERVICE_FIELDS, serviceFieldHref } from "@/lib/constants";

// 새 홍보글이 등록되면 바로 반영되도록 요청 시점에 생성합니다.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    { url: `${base}/`, lastModified: now, changeFrequency: "hourly", priority: 1 },
    { url: `${base}/posts`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${base}/service-guides`, changeFrequency: "weekly", priority: 0.8 },
    ...SERVICE_GUIDES.map(g => ({ url: `${base}/service-guides/${g.slug}`, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...GENERAL_SERVICE_FIELDS.map(field => ({ url: `${base}${serviceFieldHref(field)}`, changeFrequency: "weekly" as const, priority: 0.7 })),
    { url: `${base}/community`, changeFrequency: "daily", priority: 0.8 },
    { url: `${base}/brag`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/play`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/play/dates`, lastModified: new Date("2026-11-11T00:00:00+09:00"), changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}/play/archive`, changeFrequency: "weekly", priority: 0.5 },
    ...PLAY_REGIONS.map(r => ({url:`${base}/play/region/${r.slug}`,changeFrequency:"weekly" as const,priority:0.7})),
    ...PLAY_PLACES.map(p => ({ url: `${base}/play/${p.slug}`, lastModified: new Date(`${p.checkedAt}T00:00:00+09:00`), changeFrequency: "weekly" as const, priority: 0.7 })),
    { url: `${base}/reviews`, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/region`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    ...CATEGORIES.map((c) => ({
      url: `${base}/category/${c.slug}`,
      lastModified: now,
      changeFrequency: "hourly" as const,
      priority: 0.8,
    })),
    { url: `${base}/benefit`, lastModified: now, changeFrequency: "hourly" as const, priority: 0.9 },
    ...Object.keys(BENEFIT_PAGES).map((k) => ({
      url: `${base}/benefit/${k}`,
      lastModified: now,
      changeFrequency: "hourly" as const,
      priority: 0.7,
    })),
    ...["notices", "policy", "terms", "privacy", "contact"].map((p) => ({
      url: `${base}/${p}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.3,
    })),
  ];

  // 공개 중인 홍보글 (최대 5,000개)
  for (let page = 1; page <= 5; page++) {
    const { items } = await store.listPosts({ publicOnly: true, sort: "latest", page, pageSize: 1000 });
    for (const p of items) {
      entries.push({
        url: `${base}/post/${p.id}`,
        lastModified: new Date(p.updatedAt),
        changeFrequency: "weekly",
        priority: 0.6,
      });
    }
    if (items.length < 1000) break;
  }
  for (let page = 1; page <= 5; page++) {
    const { items } = await listCommunity({ page, pageSize: 1000 });
    for (const post of items) entries.push({ url: `${base}/community/${post.id}`, lastModified: new Date(post.updatedAt), changeFrequency: "weekly", priority: 0.7 });
    if (items.length < 1000) break;
  }
  return entries;
}
