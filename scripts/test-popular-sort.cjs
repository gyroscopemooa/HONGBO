/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const read = (p) => fs.readFileSync(p, "utf8");

test("public home and list use the same actual engagement sort", () => {
  const home = read("src/lib/queries.ts");
  const list = read("src/components/ListView.tsx");
  assert.match(home, /sort: "popular",\s*popularMode: "score"/);
  assert.match(list, /popularMode: params.sort === "popular" \? "score" : undefined/);
  assert.doesNotMatch(home, /countRecentEvents\(|popularScores\(/);
});

test("production and local score branches exclude administrative boosts", () => {
  const prod = read("src/lib/store/supabase.ts");
  const local = read("src/lib/store/local.ts");
  assert.match(prod, /q\.popularMode \?\? "score"/);
  assert.match(prod, /order\("popularity", \{ ascending: false \}\)\.order\("published_at", \{ ascending: false \}\)/);
  assert.match(local, /q\.popularMode \?\? "score"/);
  assert.match(local, /return popularity\(b\) - popularity\(a\) \|\| b\.publishedAt/);
  assert.match(read("supabase/migrations/0001_init.sql"), /popularity integer generated always as \(view_count \+ click_count \* 3\)/);
  assert.match(local, /p\.viewCount \+ p\.clickCount \* 3/);
});
