import "server-only";
import { supabaseConfigured } from "./env";
import { getAdminClient } from "./supabase/admin";

export const ALL_IN_ONE_PRICE = 14900;
export const ALL_IN_ONE_DAYS = 30;
export const ALL_IN_ONE_BUMPS = 15;
/** 계정당 24시간 다시 홍보 한도 (DB 함수 renew_promotion_post와 같은 값) */
export const DAILY_BUMPS_FREE = 1;
export const DAILY_BUMPS_MEMBER = 3;

export type MembershipPlan = "all_in_one" | "monthly_10";
export const MONTHLY_PRICE = 9900;
export const MONTHLY_DAYS = 30;
/** 동시 공개 한도: 무료 1개, 월간권 10개, 올인원 15개. 한도는 새 글 등록에만 적용하고 기존 글은 숨기지 않는다. */
export const POST_LIMIT_FREE = 1;
export const POST_LIMIT_MONTHLY = 10;
export const POST_LIMIT_ALL_IN_ONE = 15;
export const PLAN_DEPOSITOR_PREFIX: Record<MembershipPlan, string> = { all_in_one: "올인원", monthly_10: "월간" };

export function membershipOrders() {
  return getAdminClient().from("membership_orders");
}

export type MembershipOrder = {
  id: number;
  plan: MembershipPlan;
  amount_won: number;
  approved_at: string | null;
  starts_at: string | null;
  ends_at: string | null;
  bump_quota: number;
  bump_used: number;
  refunded_at: string | null;
};

const COLUMNS = "id, plan, amount_won, approved_at, starts_at, ends_at, bump_quota, bump_used, refunded_at";

export type MembershipStatus = {
  /** 지금 이용 중인 이용권 */
  current: MembershipOrder | null;
  /** 이어 붙은 이용권까지 포함한 마지막 종료 시각 */
  lastEndsAt: string | null;
  pending: { id: number; amount_won: number } | null;
};

/** 테이블이 아직 없으면(마이그레이션 전) 이용권이 없는 것으로 본다. */
export async function getMembershipStatus(userId: string, plan: MembershipPlan = "all_in_one"): Promise<MembershipStatus> {
  const empty: MembershipStatus = { current: null, lastEndsAt: null, pending: null };
  if (!supabaseConfigured()) return empty;
  const { data, error } = await membershipOrders().select(COLUMNS + ", rejected_at")
    .eq("user_id", userId).eq("plan", plan).is("rejected_at", null).order("id");
  if (error?.code === "PGRST205" || error?.code === "42P01") return empty;
  if (error) throw error;
  const rows = (data ?? []) as unknown as Array<MembershipOrder & { rejected_at: string | null }>;
  const now = Date.now();
  const live = rows.filter((row) => row.approved_at && !row.refunded_at && row.ends_at && Date.parse(row.ends_at) > now);
  const pending = rows.find((row) => !row.approved_at);
  return {
    current: live.find((row) => row.starts_at && Date.parse(row.starts_at) <= now) ?? null,
    lastEndsAt: live.reduce<string | null>((last, row) => (!last || row.ends_at! > last ? row.ends_at : last), null),
    pending: pending ? { id: pending.id, amount_won: pending.amount_won } : null,
  };
}

/** 연장 시 새 종료일 미리보기 (승인 시점에 따라 실제 시작일은 같거나 늦어질 수 있음) */
export function previewEndsAt(lastEndsAt: string | null, from = new Date()): Date {
  const base = lastEndsAt && Date.parse(lastEndsAt) > from.getTime() ? new Date(lastEndsAt) : from;
  return new Date(base.getTime() + ALL_IN_ONE_DAYS * 86_400_000);
}

/** 지금 적용되는 동시 공개 한도. 이용권 테이블이 없으면 무료 한도로 본다. */
export async function getPostLimit(userId: string): Promise<number> {
  if (!supabaseConfigured()) return POST_LIMIT_ALL_IN_ONE;
  const nowIso = new Date().toISOString();
  const { data, error } = await membershipOrders().select("plan")
    .eq("user_id", userId).not("approved_at", "is", null).is("refunded_at", null)
    .lte("starts_at", nowIso).gt("ends_at", nowIso);
  if (error?.code === "PGRST205" || error?.code === "42P01" || error?.code === "42703") return POST_LIMIT_FREE;
  if (error) throw error;
  const plans = (data ?? []).map((row) => row.plan as MembershipPlan);
  if (plans.includes("all_in_one")) return POST_LIMIT_ALL_IN_ONE;
  if (plans.includes("monthly_10")) return POST_LIMIT_MONTHLY;
  return POST_LIMIT_FREE;
}
