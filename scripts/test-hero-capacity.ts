import assert from 'node:assert/strict';
import { HERO_CUSTOMER_SLOTS, selectHeroSlides } from '../src/lib/hero-capacity';
import { isHeroLive, type HeroAd } from '../src/lib/hero-ads';
const defaults = Array.from({length:7}, (_, i) => `default-${i}`);
for (const infl of [false, true]) {
  for (let count=0; count<=15; count++) {
    const result = selectHeroSlides(Array.from({length:count},(_,i)=>i), defaults, infl);
    assert.equal(result.ads.length, Math.min(count, HERO_CUSTOMER_SLOTS));
    assert.equal(result.showInfl, infl && count < HERO_CUSTOMER_SLOTS);
    assert.equal(result.defaults.length, Math.min(defaults.length, HERO_CUSTOMER_SLOTS - result.ads.length - Number(result.showInfl)));
    assert.equal(result.total, result.ads.length + result.defaults.length + Number(result.showInfl) + 1);
    if (count >= HERO_CUSTOMER_SLOTS) assert.equal(result.total, 11);
  }
}
assert.equal(selectHeroSlides([],defaults,true).total,9);
assert.equal(selectHeroSlides([1,2],defaults,true).defaults.length,7);
assert.equal(selectHeroSlides([1,2,3],defaults,true).defaults.length,6);
assert.equal(selectHeroSlides(Array.from({length:9}),defaults,true).defaults.length,0);
const now=Date.parse('2026-11-14T12:00:00Z');
const live = {status:'active',startsAt:'2026-11-13T12:00:00Z',endsAt:'2026-11-14T12:00:00Z'} as HeroAd;
assert(isHeroLive(live,now-1));
assert(!isHeroLive(live,now));
assert(!isHeroLive({...live,status:'requested'},now-1));
const restored = selectHeroSlides([live].filter(a=>isHeroLive(a,now)),defaults,true);
assert.equal(restored.defaults.length,7);
assert.equal(restored.total,9);
console.log('PASS 10 customer ads, 11th application slide, optional infl09, overflow clamp and expiration restoration');
