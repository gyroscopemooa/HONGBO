export const WEEKLY_POPULAR_HOURS = 168;
type Rankable = { id: number; publishedAt: string };
type Event = { type: string; postId: number | null; at: string };

export function tallyWeeklyScores(events: readonly Event[], now: number): Map<number, number> {
  const since = now - WEEKLY_POPULAR_HOURS * 3_600_000;
  const scores = new Map<number, number>();
  for (const e of events) {
    const at = Date.parse(e.at);
    if (e.postId == null || !Number.isFinite(at) || at <= since || at > now) continue;
    const weight = e.type === "post_view" ? 1 : e.type === "external_click" ? 3 : 0;
    if (weight) scores.set(e.postId, (scores.get(e.postId) ?? 0) + weight);
  }
  return scores;
}

export function rankWeeklyPosts<T extends Rankable>(posts: readonly T[], scores: ReadonlyMap<number, number>): T[] {
  const score = (p: T) => scores.get(p.id) ?? 0;
  return posts.filter(p => score(p) > 0).sort((a, b) =>
    score(b) - score(a) || Date.parse(b.publishedAt) - Date.parse(a.publishedAt) || b.id - a.id
  );
}
