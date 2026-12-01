/** 신청 카드 앞에 표시할 수 있는 고객 광고 정원. */
export const HERO_CUSTOMER_SLOTS = 10;
export const HERO_FULL_MESSAGE = `홈 슬라이드 광고 ${HERO_CUSTOMER_SLOTS}자리가 모두 차 있어요.`;

/** 기본 안내는 남은 자리만 사용하고, 광고가 줄면 자동 복원됩니다. */
export function selectHeroSlides<A, B>(ads: readonly A[], defaults: readonly B[], showInfl09: boolean) {
  const visibleAds = ads.slice(0, HERO_CUSTOMER_SLOTS);
  const remaining = HERO_CUSTOMER_SLOTS - visibleAds.length;
  const showInfl = showInfl09 && remaining > 0;
  const visibleDefaults = defaults.slice(0, remaining - Number(showInfl));
  return { ads: visibleAds, defaults: visibleDefaults, showInfl, total: visibleAds.length + visibleDefaults.length + Number(showInfl) + 1 };
}
