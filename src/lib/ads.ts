import type { Ad } from "./types";

/** 프리미엄(정사각) 광고 동시 노출 가능 수 — 넘치면 홈에서 가로 슬라이드로 움직여요 */
export const AD_PREMIUM_SLOTS = 20;
/** DB의 slot_no 컬럼이 1~10만 허용해서, 칸 번호는 10번까지만 매겨요 */
export const AD_SLOT_NO_MAX = 10;
/** 유료 와이드 배너 동시 노출 가능 수 */
export const AD_BANNER_SLOTS = 10;
/** 무료 체험 배너와 최신 글이 함께 쓰는 자리 수 */
export const AD_FREE_BANNER_SLOTS = 3;

export function bannerAvailability(ads: Array<Pick<Ad, "kind" | "freeTrial">>, freeTrial: boolean) {
  const used = ads.filter((ad) => ad.kind === "banner" && Boolean(ad.freeTrial) === freeTrial).length;
  const capacity = freeTrial ? AD_FREE_BANNER_SLOTS : AD_BANNER_SLOTS;
  const label = freeTrial ? "무료 체험" : "유료 광고";
  return { used, capacity, label, fullMessage: used >= capacity ? `와이드 배너 ${label} ${capacity}자리가 모두 차 있어요.` : null };
}

/** 구 무료 신청 화면에서 넘어온 요청은 유료 신청으로 자동 전환하지 않습니다. */
export function paidAdApplicationError(formData: Pick<FormData, "get">): string | null {
  return formData.get("applicationType") === "paid" ? null : "무료 광고 체험 모집이 종료됐어요. 페이지를 새로고침하고 유료 광고 요금을 확인한 뒤 신청해주세요.";
}

/** 만료된 기존 체험 이력은 보존하되 새 유료 신청을 막지 않습니다. */
export function blocksNewAdRequest(ad: Pick<Ad, "postId" | "kind" | "freeTrial" | "status" | "endsAt">, postId: number, kind: Ad["kind"], now = Date.now()): boolean {
  if (ad.postId !== postId || ad.kind !== kind) return false;
  return !ad.freeTrial || ad.status === "requested" || (!!ad.endsAt && new Date(ad.endsAt).getTime() > now);
}

export const AD_PLANS = {
  week: { label: "1주일", days: 7 },
  month: { label: "1개월", days: 30 },
} as const;

/** 가격(원). 프리미엄: 주 30,000 / 월 50,000. 배너 가격은 임시값이므로 운영 전에 확정하세요. */
export const AD_PRICES: Record<Ad["kind"], Record<Ad["plan"], number>> = {
  premium: { week: 30_000, month: 50_000 },
  banner: { week: 50_000, month: 100_000 },
};

export const AD_KIND_LABEL: Record<Ad["kind"], string> = { premium: "프리미엄 상단 고정", banner: "와이드 배너" };

/** 입금 계좌 (신청 직후 화면과 내 신청 내역에 그대로 안내됩니다) */
export const AD_BANK = { bank: "토스뱅크", number: "1002-4689-8286", holder: "전민수(자이로스코프)" } as const;
/** 미입금 시 신청이 취소될 수 있는 기간(일) */
export const AD_PAY_DAYS = 3;

/** 입금자명 — 신청 번호가 붙어 입금 내역에서 바로 찾을 수 있어요. */
export const depositorName = (adId: number) => `더홍보${adId}`;
export const adPrice = (a: Pick<Ad, "kind" | "plan">) => AD_PRICES[a.kind][a.plan];

export const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

export function adEndsAt(plan: Ad["plan"], from = new Date()): string {
  return new Date(from.getTime() + AD_PLANS[plan].days * 86_400_000).toISOString();
}

/** 지금 노출 중인 광고인가 */
export function isAdLive(a: Pick<Ad, "status" | "startsAt" | "endsAt">, now = Date.now()): boolean {
  return (
    a.status === "active" &&
    !!a.startsAt &&
    !!a.endsAt &&
    new Date(a.startsAt).getTime() <= now &&
    new Date(a.endsAt).getTime() > now
  );
}

/** 사용 중이 아닌 가장 낮은 프리미엄 칸 번호. 모두 차 있으면 null */
export function nextFreeSlot(liveAds: Array<Pick<Ad, "kind" | "slotNo">>): number | null {
  const used = new Set(liveAds.filter((a) => a.kind === "premium" && a.slotNo != null).map((a) => a.slotNo));
  for (let i = 1; i <= AD_SLOT_NO_MAX; i++) if (!used.has(i)) return i;
  return null;
}

/** 새로고침마다 순서를 섞어 모든 광고주가 앞자리를 고르게 나눠 갖게 합니다. */
export function shuffle<T>(list: readonly T[], random = Math.random): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** 와이드 배너는 요청마다 유료 광고를 먼저 섞고, 무료 체험/운영자 안내는 그 뒤에 섞습니다.
 * 운영자 글에 실제 활성 광고가 있으면 일반 광고와 동일하게 취급합니다.
 * DB 조회 결과의 캐시 순서는 노출 순서에 영향을 주지 않습니다.
 */
export function selectWideBannerAds<T extends { post: { id: number }; freeTrial: boolean }, H extends { post: { id: number } }>(
  items: readonly T[], house: H | null, paidCapacity: number, freeCapacity: number, random = Math.random,
) {
  const paid = shuffle(items.filter(a => !a.freeTrial), random).slice(0, paidCapacity);
  const free = shuffle(items.filter(a => a.freeTrial), random).slice(0, freeCapacity);
  const fallback = house && !items.some(a => a.post.id === house.post.id) ? [house] : [];
  return { bannerAds: [...paid, ...shuffle<T | H>([...free, ...fallback], random)], freeCount: free.length };
}

/**
 * 운영자 광고 — 프리미엄 첫 칸에 고정하며 와이드에서는 유료 광고보다 뒤에 표시합니다.
 * 글 번호는 운영 DB 기준이며, 공개 중인 글만 표시합니다.
 */
export const HOUSE_AD_POST_ID = 41;

/** 두 기간이 겹치는가 */
export const overlaps = (aS: number, aE: number, bS: number, bE: number) => aS < bE && bS < aE;

/** 기간 안에서 동시에 노출될 프리미엄 광고의 최대 개수(겹치는 구간 기준) */
export function maxConcurrent(ranges: Array<{ s: number; e: number }>): number {
  const ev = ranges.flatMap((r) => [[r.s, 1], [r.e, -1]] as const).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  let cur = 0;
  let max = 0;
  for (const [, d] of ev) {
    cur += d;
    max = Math.max(max, cur);
  }
  return max;
}

/** 새 기간이 기존 프리미엄 광고와 겹쳐 동시 칸 수를 넘기는지 검사. 문제가 없으면 null */
export function premiumCapacityError(existing: Array<Pick<Ad, "startsAt" | "endsAt">>, startsAt: string, endsAt: string): string | null {
  const s = new Date(startsAt).getTime();
  const e = new Date(endsAt).getTime();
  const near = existing
    .filter((a) => a.startsAt && a.endsAt)
    .map((a) => ({ s: new Date(a.startsAt!).getTime(), e: new Date(a.endsAt!).getTime() }))
    .filter((r) => overlaps(r.s, r.e, s, e))
    .map((r) => ({ s: Math.max(r.s, s), e: Math.min(r.e, e) }));
  return maxConcurrent([...near, { s, e }]) > AD_PREMIUM_SLOTS ? `그 기간에 프리미엄 ${AD_PREMIUM_SLOTS}칸이 이미 모두 차 있어요. 기간을 바꿔주세요.` : null;
}

/** 승인됐지만 아직 시작 전인(예약된) 광고인가 */
export const isAdScheduled = (a: Pick<Ad, "status" | "startsAt">, now = Date.now()) =>
  a.status === "active" && !!a.startsAt && new Date(a.startsAt).getTime() > now;

/** 추천 홍보 한 페이지(2줄)에 담는 카드 수 */
export const PREMIUM_PAGE_SIZE = 10;

/**
 * 페이지가 여러 개일 때 날마다(한국 시간) 어느 페이지부터 보여 줄지 정해 앞·뒤 페이지 광고가 고르게 앞자리를 나눠 갖게 해요.
 * 같은 날에는 모든 방문자에게 같은 순서예요.
 */
export function dailyPageOffset(pages: number, now = Date.now()): number {
  if (pages < 2) return 0;
  return Math.floor((now + 9 * 3_600_000) / 86_400_000) % pages;
}
