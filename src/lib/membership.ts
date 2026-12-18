import "server-only";
import { supabaseConfigured } from "./env";
import { getAdminClient } from "./supabase/admin";

export const ALL_IN_ONE_PRICE = 14900;
export const ALL_IN_ONE_DAYS = 30;
export const ALL_IN_ONE_BUMPS = 15;
/** 계정당 24시간 다시 홍보 한도 (DB 함수 renew_promotion_post와 같은 값) */
export const DAILY_BUMPS_FREE = 1;
export const DAILY_BUMPS_MEMBER = 3;

export function membershipOrders() {
  return getAdminClient().from("membership_orders");
}

export type MembershipOrder = {
  id: number;
  amount_won: number;
  approved_at: string | null;
  starts_at: string | null;
  ends_at: string | null;
  bump_quota: number;
  bump_used: number;
  refunded_at: string | null;
};

const COLUMNS = "id, amount_won, approved_at, starts_at, ends_at, bump_quota, bump_used, refunded_at";

export type MembershipStatus = {
  /** 지금 이용 중인 이용권 */
  current: MembershipOrder | null;
  /** 이어 붙은 이용권까지 포함한 마지막 종료 시각 */
  lastEndsAt: string | null;
  pending: { id: number; amount_won: number } | null;
};

/** 테이블이 아직 없으면(마이그레이션 전) 이용권이 없는 것으로 본다. */
export async function getMembershipStatus(userId: string): Promise<MembershipStatus> {
  const empty: MembershipStatus = { current: null, lastEndsAt: null, pending: null };
  if (!supabaseConfigured()) return empty;
  const { data, error } = await membershipOrders().select(COLUMNS + ", rejected_at")
    .eq("user_id", userId).is("rejected_at", null).order("id");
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
