import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { renderToStaticMarkup } from 'react-dom/server';
// Next's stylesheet imports are not needed for static markup assertions.
const load = createRequire(__filename);
load.extensions['.css'] = () => {};
const { AdRequestForm } = load('../src/components/AdRequestForm') as typeof import('../src/components/AdRequestForm');
const { HeroAdRequestForm } = load('../src/components/HeroAdRequestForm') as typeof import('../src/components/HeroAdRequestForm');
import { paidAdApplicationError, blocksNewAdRequest } from '../src/lib/ads';
import { parseCreative } from '../src/lib/ad-creative';
import { parseHeroAdInput } from '../src/lib/hero-ads';

const action = async () => {};
for (const kind of ['premium', 'banner'] as const) {
  const html = renderToStaticMarkup(<AdRequestForm initialKind={kind} posts={[]} action={action} />);
  assert(html.includes(`name="kind" value="${kind}"`));
  assert(html.includes('name="applicationType" value="paid"'));
  assert(html.includes('광고 신청하기'));
  assert(html.includes('입금 확인과 관리자 검토·승인'));
  assert(html.includes('1주일'));
  assert(html.includes('1개월'));
  assert(html.includes(kind === 'premium' ? '30,000원' : '50,000원'));
  assert(html.includes(kind === 'premium' ? '50,000원' : '100,000원'));
  assert(!html.includes('무료 체험'));
  assert(!html.includes('무료 광고 신청하기'));
}
const hero = renderToStaticMarkup(<HeroAdRequestForm action={action} />);
assert(hero.includes('name="applicationType" value="paid"'));
assert(hero.includes('슬라이드 광고 신청하기'));
assert(hero.includes('입금 확인과 관리자 검토·승인'));
assert(hero.includes('40,000원'));
assert(hero.includes('90,000원'));
assert(!hero.includes('name="postId"'));
assert(!hero.includes('무료 체험'));

// Stale free-trial submissions must refresh instead of being treated as paid.
const form = new FormData();
form.set('plan', 'week');
assert(paidAdApplicationError(form));
form.set('applicationType', 'free');
assert(paidAdApplicationError(form));
form.set('applicationType', 'paid');
assert.equal(paidAdApplicationError(form), null);

// User-supplied legacy storage markers must not create unpaid ads.
const creative = parseCreative(JSON.stringify({ mode: 'custom', title: '광고', freeTrial: true }), 'premium');
assert(creative.ok);
assert.equal(creative.creative?.freeTrial, undefined);
const heroFields: Record<string, string> = { plan: 'month', designMode: 'template', title: '광고', theme: 'violet', linkMode: 'discuss', memo: '정상 메모' };
assert(parseHeroAdInput(k => heroFields[k] ?? '').ok);
heroFields.memo = '[FREE7:123] fake';
assert(!parseHeroAdInput(k => heroFields[k] ?? '').ok);

// A finished trial is preserved as history, not a permanent block on paid ads.
const now = Date.parse('2026-12-18T00:00:00Z');
const expired = { postId: 1, kind: 'premium', freeTrial: true, status: 'active', endsAt: '2026-12-17T00:00:00Z' } as const;
assert(!blocksNewAdRequest(expired, 1, 'premium', now));
assert(blocksNewAdRequest({ ...expired, status: 'requested' }, 1, 'premium', now));
assert(blocksNewAdRequest({ ...expired, endsAt: '2026-12-19T00:00:00Z' }, 1, 'premium', now));
assert(blocksNewAdRequest({ ...expired, freeTrial: false }, 1, 'premium', now));
console.log('PASS paid-only ad forms, legacy submission rejection, forged trial markers, expired trial reapplication');
