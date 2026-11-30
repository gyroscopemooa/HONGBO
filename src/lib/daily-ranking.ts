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
