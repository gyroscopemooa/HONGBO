import { PERIOD_FILTERS, SALE_KINDS, own, type PeriodFilter } from "./promotion-fields";
import { isServiceField, isServicePriceFilter, type ServiceField, type ServicePriceFilter } from "./constants";
import { isRegion } from "./policy";
import { cleanQuery, parsePositiveInt, pickFirst } from "./utils";

export type SearchParams = Record<string, string | string[] | undefined>;

export interface ListParams {
  sort: "latest" | "popular" | "published" | "weekly";
  page: number;
  region?: string;
  q: string;
  service?: ServiceField;
  price?: ServicePriceFilter;
  field?: string;
  sale?: string;
  period?: PeriodFilter;
}

export function parseListParams(sp: SearchParams, defaultSort: ListParams["sort"] = "latest"): ListParams {
  const sortRaw = pickFirst(sp.sort);
  const region = pickFirst(sp.region);
  const service = pickFirst(sp.service);
  const price = pickFirst(sp.price);
  return {
    sort: sortRaw === "weekly" || sortRaw === "popular" || sortRaw === "latest" || sortRaw === "published" ? sortRaw : defaultSort,
    page: Math.min(parsePositiveInt(sp.page, 1), 500),
    region: isRegion(region) ? region : undefined,
    q: cleanQuery(sp.q),
    service: isServiceField(service) ? service : undefined,
    price: isServicePriceFilter(price) ? price : undefined,
    field: /^[a-z-]{1,30}$/.test(pickFirst(sp.field) ?? "") ? pickFirst(sp.field) : undefined,
    sale: own(SALE_KINDS,pickFirst(sp.sale)) ? pickFirst(sp.sale) : undefined,
    period: own(PERIOD_FILTERS,pickFirst(sp.period)) ? pickFirst(sp.period) as PeriodFilter : undefined,
  };
}

/** 쿼리스트링을 가진 URL 생성 (값이 없거나 기본값이면 생략) */
export function buildHref(base: string, params: Record<string, string | number | undefined | null>): string {
  const usp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    usp.set(k, String(v));
  }
  const qs = usp.toString();
  return qs ? `${base}?${qs}` : base;
}
