import "server-only";
import { applyPremiumCreative } from "./ad-creative";
import { PROMOTION_WRITING_GUIDE_ID } from "./promotion-writing-guide";
import { AD_PREMIUM_SLOTS, HOUSE_AD_POST_ID, bannerAvailability, shuffle } from "./ads";
import { LIMITS } from "./constants";
import { store } from "./store";
import { readWithin, optionalRead } from "./public-read";
import type { AdCreative, Post } from "./types";

/** 공개 인기순은 누적 유효 조회 + 외부 클릭 × 3으로 항상 정렬합니다. */
export const getPopularMode = (): Promise<"score"> => Promise.resolve("score");

/** 홈과 전체/분류 목록에서 동일한 인기순을 사용합니다. */
export async function getPopularPosts(limit: number): Promise<Post[]> {
  const { items } = await store.listPosts({
    publicOnly: true,
    sort: "popular",
    popularMode: "score",
    pageSize: Math.max(limit, 1),
    includeTotal: false,
  });
  return items.slice(0, Math.max(limit, 0));
}

/** 지금 노출 중인 광고 글. 광고 테이블이 아직 없어도 홈이 깨지지 않도록 실패하면 빈 목록을 돌려줍니다. */
export async function getLiveAdPosts(kind: "premium" | "banner", category?: string): Promise<Post[]> {
  try {
    const ads = await store.listAds({ kind, liveOnly: true });
    const seen = new Set<number>();
    const list: Post[] = [];
    const posts = await store.getPosts(ads.map((a) => a.postId));
    for (const [i, a] of ads.entries()) {
      const p = posts[i];
      if (!p || !isPostPublic(p) || seen.has(p.id)) continue;
      if (category && p.category !== category) continue;
      seen.add(p.id);
      // 프리미엄 카드는 직접 정한 이미지·문구가 있으면 덮어씌웁니다(링크는 원래 글 그대로).
      list.push(kind === "premium" ? { ...applyPremiumCreative(p, a.creative), adFree: a.creative?.badge === "free" } : p);
    }
    return kind === "premium" ? shuffle(list).slice(0, AD_PREMIUM_SLOTS) : shuffle(list);
  } catch {
    return [];
  }
}

/** 지금 노출 중인 배너 광고 — 글과 함께 제작 정보(직접 제작/업로드)를 돌려줍니다. */
async function getLiveBannerAds() {
  try {
    const ads = await store.listAds({ kind: "banner", liveOnly: true });
    const out: Array<{ post: Post; creative: AdCreative | null; freeTrial: boolean }> = [];
    const seen = new Set<number>();
    const posts = await store.getPosts(ads.map((a) => a.postId));
    for (const [i, a] of ads.entries()) {
      const p = posts[i];
      if (!p || !isPostPublic(p) || seen.has(p.id)) continue;
      seen.add(p.id);
      out.push({ post: p, creative: a.creative, freeTrial: Boolean(a.freeTrial) });
    }
    return {
      items: out, // 노출 순서는 홈 렌더링에서 요청마다 결정합니다.
      free: bannerAvailability(ads, true),
      paid: bannerAvailability(ads, false),
    };
  } catch {
    return { items: [], free: bannerAvailability([], true), paid: bannerAvailability([], false) };
  }
}

/** 운영자 고정 광고를 항상 맨 앞에 둡니다(이미 목록에 있으면 앞으로 옮겨요). */
function pinFirst(list: Post[], pinned: Post): Post[] {
  return [{ ...pinned, adPinned: true }, ...list.filter((p) => p.id !== pinned.id)];
}

/** 전체/카테고리 목록 상단 "추천 홍보". 유료 광고가 자리를 다 채우지 않으면 운영자 고정 광고가 맨 앞에 들어갑니다(홈과 동일). */
export async function getTopAds(category?: string): Promise<Post[]> {
  const ads = await getLiveAdPosts("premium", category);
  const house = await store.getPost(HOUSE_AD_POST_ID).catch(() => null);
  if (house && isPostPublic(house) && (!category || house.category === category)) return pinFirst(ads, house);
  return ads;
}

/** 공개 데이터만 서버 인스턴스별로 재사용하고 동시 요청을 하나로 합칩니다. 실패는 캐시하지 않습니다. */
export function timedPublicCache<T>(ttlMs: number, load: () => Promise<T>) {
  let entry: { at: number; data: Promise<T> } | null = null;
  const get = () => {
    const now = Date.now();
    if (entry && now - entry.at < ttlMs) return entry.data;
    const data = Promise.resolve().then(load);
    entry = { at: now, data };
    data.catch(() => { if (entry?.data === data) entry = null; });
    return data;
  };
  return { get, invalidate: () => { entry = null; } };
}

const homeCore = timedPublicCache(3 * 60_000, loadHomeCore);
const homeAds = timedPublicCache(45_000, loadHomeAds);

/** 댓글 등 카드 통계 변경 후 같은 인스턴스의 홈 캐시를 무효화합니다. */
export function invalidateHomeData() {
  homeCore.invalidate();
  homeAds.invalidate();
}

/** 최신순 목록에서 운영자 안내글을 2번째 칸에 둡니다. 1번째는 실제 최신글로 남겨둡니다. */
export function pinSecond(list: Post[], pinned: Post | null | undefined): Post[] {
  if (!pinned) return list;
  const rest = list.filter((p) => p.id !== pinned.id);
  return [...rest.slice(0, 1), pinned, ...rest.slice(1)].slice(0, Math.max(list.length, 2));
}

export async function getHomeData() {
  const [core, ads] = await Promise.all([homeCore.get(), optionalRead("home.ads", homeAds.get, { premium: [], adBanners: { items: [], free: bannerAvailability([], true), paid: bannerAvailability([], false) }, pinnedBanner: null })]);
  return { ...core, ...ads };
}

async function loadHomeCore() {
  const [popular, latest, published, side, strip, notices, exclusive, weekly, guide] = await Promise.all([
    optionalRead("home.popular", () => getPopularPosts(22), []),
    readWithin("home.latest", () => store.listPosts({ publicOnly: true, sort: "latest", pageSize: 20, includeTotal: false })),
    optionalRead("home.published", () => store.listPosts({ publicOnly: true, sort: "published", pageSize: 20, includeTotal: false }), null),
    optionalRead("home.side-banners", () => store.listBanners({ activeOnly: true, placement: "side" }), []),
    optionalRead("home.strip-banners", () => store.listBanners({ activeOnly: true, placement: "strip" }), []),
    optionalRead("home.notices", () => store.listNotices(5), []),
    optionalRead("home.exclusive", () => store.listPosts({ publicOnly: true, benefit: "exclusive", sort: "latest", page: 1, pageSize: 50 }), { items: [], total: 0 }),
    optionalRead("home.weekly", () => store.listPosts({ publicOnly: true, sort: "weekly", pageSize: 22 }), null),
    optionalRead("home.guide", () => store.getPost(PROMOTION_WRITING_GUIDE_ID), null),
  ]);
  const guideOk = guide && isPostPublic(guide) ? guide : null;
  return { popular, weekly: weekly?.items ?? null, latest: pinSecond(latest.items, guideOk), published: published?.items ?? [], sideBanners: side, stripBanners: strip, notices, exclusive };
}

async function loadHomeAds() {
  const [premium, adBanners, house] = await Promise.all([
    getLiveAdPosts("premium"),
    getLiveBannerAds(),
    store.getPost(HOUSE_AD_POST_ID).catch(() => null),
  ]);
  const houseOk = house && isPostPublic(house) ? house : null;
  const premiumOut = houseOk ? pinFirst(premium, houseOk) : premium;
  const pinnedBanner = houseOk ? adBanners.items.find(({ post }) => post.id === houseOk.id) ?? { post: houseOk, creative: null } : null;
  return { premium: premiumOut, adBanners, pinnedBanner };
}

export function isPostPublic(p: Pick<Post, "status" | "expiresAt">): boolean {
  return p.status === "active" && (!p.expiresAt || new Date(p.expiresAt).getTime() > Date.now());
}

export function postExpiryFromNow(): string {
  return new Date(Date.now() + LIMITS.postLifetimeDays * 86_400_000).toISOString();
}

/** 표시용 상태 (active 이지만 기간이 지난 글은 expired) */
export function effectiveStatus(p: Pick<Post, "status" | "expiresAt">): Post["status"] {
  if (p.status === "active" && p.expiresAt && new Date(p.expiresAt).getTime() <= Date.now()) return "expired";
  return p.status;
}
