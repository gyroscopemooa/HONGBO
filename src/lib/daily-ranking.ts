import { resolveServiceCategory, resolveServiceField, legacyServiceField, type CategorySlug, type ServiceField } from "./constants";

export type DailyRankEntry = { id: number; title: string; score: number; clicks: number; views: number };
export type RankPost = { id: number; title: string; category: CategorySlug; extra?: { serviceField?: unknown } | null; status: string; expiresAt?: string | null };
export type RankEvent = { type: string; post: RankPost | null };

export function koreaDate(now = new Date()): string {
  return new Date(now.getTime() + 9 * 3600000).toISOString().slice(0, 10);
}
export function rankingDate(value: unknown, today = koreaDate()): string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value > today || value < "2000-01-01") return today;
  const d = new Date(value + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === value ? value : today;
}
export function rankingBounds(date: string) {
  const start = new Date(date + "T00:00:00+09:00");
  return { start: start.toISOString(), end: new Date(start.getTime() + 86400000).toISOString() };
}
export const RANK_PERIODS = {
  today: "오늘",
  week: "일주일",
  month: "한 달",
  halfYear: "6개월",
  year: "1년",
  all: "전체",
} as const;
export type RankPeriod = keyof typeof RANK_PERIODS;

export function rankingPeriod(value: unknown): RankPeriod {
  return typeof value === "string" && Object.hasOwn(RANK_PERIODS, value) ? value as RankPeriod : "today";
}

export function rankingPeriodBounds(period: RankPeriod, today = koreaDate()) {
  const { start, end } = rankingBounds(today);
  if (period === "today") return { start, end };
  if (period === "all") return { start: "2000-01-01T00:00:00.000Z", end };

  const first = new Date(today + "T00:00:00Z");
  if (period === "week") {
    first.setUTCDate(first.getUTCDate() - 6);
  } else {
    const months = { month: 1, halfYear: 6, year: 12 }[period];
    const day = first.getUTCDate();
    first.setUTCDate(1);
    first.setUTCMonth(first.getUTCMonth() - months);
    const lastDay = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
    first.setUTCDate(Math.min(day, lastDay));
  }
  return { start: rankingBounds(first.toISOString().slice(0, 10)).start, end };
}

export function collectRank(scores: Map<number, DailyRankEntry>, event: RankEvent, category: CategorySlug, service?: ServiceField, now = Date.now()) {
  const p = event.post;
  if (!p || p.status !== "active" || (p.expiresAt && new Date(p.expiresAt).getTime() <= now)) return;
  const normalized = resolveServiceCategory(p.category, p.extra?.serviceField);
  if (normalized !== category || (service && resolveServiceField(normalized, legacyServiceField(p.category) ?? p.extra?.serviceField) !== service)) return;
  if (event.type !== "post_view" && event.type !== "external_click") return;
  const row = scores.get(p.id) ?? { id: p.id, title: p.title, score: 0, views: 0, clicks: 0 };
  if (event.type === "post_view") { row.views++; row.score++; }
  else { row.clicks++; row.score += 3; }
  scores.set(p.id, row);
}
export function finishRanking(scores: Map<number, DailyRankEntry>, limit = 10) {
  return [...scores.values()].sort((a,b) => b.score - a.score || b.clicks - a.clicks || a.id - b.id).slice(0, limit);
}
