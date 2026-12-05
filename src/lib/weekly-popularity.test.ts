import { test } from "node:test";
import assert from "node:assert/strict";
import { rankWeeklyPosts, tallyWeeklyScores, WEEKLY_POPULAR_HOURS } from "./weekly-popularity";

const now = Date.parse("2026-12-05T10:00:00Z");
const event = (postId: number, type: string, hours: number) => ({ postId, type, at: new Date(now - hours * 3_600_000).toISOString() });
test("rolling 168 hours, valid events only, click weight 3", () => {
  const scores = tallyWeeklyScores([event(1, "post_view", 1), event(1, "external_click", 167.99), event(2, "post_view", 168), event(3, "external_click", 169), event(4, "search", 2), event(5, "post_view", -1)], now);
  assert.equal(WEEKLY_POPULAR_HOURS, 168);
  assert.deepEqual([...scores], [[1, 4]]);
});
test("rank after filtering, omit zero scores, deterministic ties and pagination", () => {
  const posts = [
    {id:1,publishedAt:"2026-12-01T00:00:00Z",viewCount:9999,adminPinned:true},
    {id:2,publishedAt:"2026-12-02T00:00:00Z",viewCount:0,adminPinned:false},
    {id:3,publishedAt:"2026-12-03T00:00:00Z",viewCount:0,adminPinned:false},
    {id:4,publishedAt:"2026-12-03T00:00:00Z",viewCount:0,adminPinned:false},
  ];
  const scores = new Map([[1,0],[2,5],[3,5],[4,5],[99,999]]);
  const ranked = rankWeeklyPosts(posts,scores);
  assert.deepEqual(ranked.map(p=>p.id),[4,3,2]);
  assert.deepEqual(ranked.slice(2,4).map(p=>p.id),[2]);
  assert.deepEqual(rankWeeklyPosts(posts.filter(p=>p.id===2),scores).map(p=>p.id),[2]);
  assert.deepEqual(rankWeeklyPosts(posts,new Map()),[]);
});
