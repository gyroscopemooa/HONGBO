import assert from "node:assert/strict";
import { selectWideBannerAds, shuffle } from "../src/lib/ads";
import { selectHeroSlides } from "../src/lib/hero-capacity";

const entry = (id: number, freeTrial = false) => ({ post: { id }, freeTrial });
const items = [entry(1), entry(2), entry(3), entry(4, true), entry(5, true)];
const house = { post: { id: 41 } };
const ids = (rows: Array<{ post: { id: number } }>) => rows.map(a => a.post.id);

// Same cached input, different RNG: different first paid advertiser; no mutation.
const first = selectWideBannerAds(items, house, 10, 3, () => 0);
const second = selectWideBannerAds(items, house, 10, 3, () => 0.99);
assert.notEqual(first.bannerAds[0].post.id, second.bannerAds[0].post.id);
assert.deepEqual(ids(first.bannerAds).slice(0, 3).sort(), [1, 2, 3]);
assert.deepEqual(ids(first.bannerAds).sort((a, b) => a - b), [1, 2, 3, 4, 5, 41]);
assert.equal(first.freeCount, 2);
assert.deepEqual(ids(items), [1, 2, 3, 4, 5]);

// A real house campaign is not duplicated or granted a privileged slot.
const actualHouse = selectWideBannerAds([...items, entry(41)], house, 10, 3, () => 0);
assert.equal(ids(actualHouse.bannerAds).filter(id => id === 41).length, 1);
assert.deepEqual(ids(actualHouse.bannerAds).slice(0, 4).sort((a, b) => a - b), [1, 2, 3, 41]);
const limited = selectWideBannerAds(items, house, 2, 1, () => 0);
assert.equal(limited.bannerAds.length, 4);
assert.equal(limited.freeCount, 1);
assert.deepEqual(ids(selectWideBannerAds([], house, 10, 3).bannerAds), [41]);
assert.deepEqual(selectWideBannerAds([], null, 10, 3).bannerAds, []);

// Hero preserves all customer ads within capacity and randomizes their first slide.
const hero = [1, 2, 3];
const h1 = selectHeroSlides(shuffle(hero, () => 0), ["default"], true);
const h2 = selectHeroSlides(shuffle(hero, () => 0.99), ["default"], true);
assert.notEqual(h1.ads[0], h2.ads[0]);
assert.deepEqual([...h1.ads].sort(), hero);
assert.deepEqual([...h2.ads].sort(), hero);
assert.equal(h1.total, 6);
console.log("Ad rotation tests passed");
