import type { CategorySlug } from "./constants";
import { koreaDate } from "./daily-ranking";

const FIELDS: Partial<Record<CategorySlug, Record<string, string>>> = {
  "ai-services": { translation:"번역·통역", generative:"생성형 AI", automation:"업무 자동화", chatbot:"AI 챗봇", analysis:"분석·검색", other:"기타" },
  apps: { games:"게임", social:"소셜·데이팅", productivity:"생산성", lifestyle:"생활", health:"건강", other:"기타" },
  websites: { saas:"SaaS", tools:"웹 도구", community:"커뮤니티", platform:"플랫폼", other:"기타" },
  products: { food:"식품", beauty:"뷰티", fashion:"패션", home:"생활용품", electronics:"전자기기", digital:"디지털상품", other:"기타" },
  events: { survey:"설문·인터뷰", trial:"체험단", education:"교육생", beta:"베타테스터", team:"팀원", social:"소개팅·모임", exhibition:"박람회·행사", other:"기타" },
};
export const SALE_KINDS = { regular:"일반 판매", group:"공동구매", funding:"펀딩", used:"중고 판매", preorder:"예약 판매" };
export const PERIOD_FILTERS = { ongoing:"상시", limited:"기간 한정", today:"오늘 마감", soon:"7일 이내 마감", ended:"종료" };
export type PeriodFilter = keyof typeof PERIOD_FILTERS;
export function own(o: object, key: unknown): key is string { return typeof key === "string" && Object.prototype.hasOwnProperty.call(o,key); }
export function promotionFields(category: CategorySlug | "" | undefined): Record<string,string> { return category ? FIELDS[category] ?? {} : {}; }
export function promotionFieldLabel(category: CategorySlug, field?: string): string | undefined { const fields = promotionFields(category); return own(fields,field) ? fields[field] : undefined; }
export function validDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || s < "2000-01-01" || s > "9999-12-31") return false;
  const d = new Date(s+"T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === s;
}
export function datePlus(s: string, days: number) { return new Date(Date.parse(s+"T00:00:00Z")+days*86400000).toISOString().slice(0,10); }
export type PromotionPeriod = { promotionMode?: "ongoing"|"limited"; promotionStart?: string; promotionEnd?: string };
export function matchesPromotionPeriod(p: PromotionPeriod, filter: PeriodFilter, today = koreaDate()) {
  const end = p.promotionEnd;
  if (filter === "ongoing") return p.promotionMode === "ongoing";
  if (filter === "limited") return p.promotionMode === "limited" && !!end;
  if (!end) return false;
  if (filter === "ended") return end < today;
  if (filter === "today") return end === today;
  return end >= today && end <= datePlus(today,7);
}
export function promotionPeriodLabel(p: PromotionPeriod, today = koreaDate()): string | undefined {
  if (p.promotionMode === "ongoing") return "상시";
  if (!p.promotionEnd || !validDate(p.promotionEnd)) return undefined;
  if (p.promotionEnd < today) return "종료";
  if (p.promotionStart && p.promotionStart > today) return "시작 예정";
  const days = Math.round((Date.parse(p.promotionEnd)-Date.parse(today))/86400000);
  return days === 0 ? "오늘 마감" : days <= 7 ? "D-"+days : undefined;
}
