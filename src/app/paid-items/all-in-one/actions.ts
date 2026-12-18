"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/env";
import { ALL_IN_ONE_PRICE, MONTHLY_PRICE, membershipOrders } from "@/lib/membership";
import { notifyAdmin } from "@/lib/notify";
import { getAdminClient } from "@/lib/supabase/admin";

function refresh() {
  revalidatePath("/paid-items/all-in-one");
  revalidatePath("/paid-items/monthly");
  revalidatePath("/admin/duplicate-tickets");
  revalidatePath("/mypage");
}

function orderId(form: FormData): number | null {
  const id = Number(form.get("id"));
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

export async function requestMembership() {
  const user = await getCurrentUser();
  if (!user || user.status === "blocked" || !supabaseConfigured()) return;
  const { data, error } = await membershipOrders()
    .insert({ user_id: user.id, amount_won: ALL_IN_ONE_PRICE }).select("id").single();
  if (error?.code === "23505") return refresh();
  if (error) throw error;
  await notifyAdmin("[더홍보] 올인원 패키지 입금 확인 요청", [
    `입금자명: 올인원${data.id}`,
    `금액: ${ALL_IN_ONE_PRICE.toLocaleString("ko-KR")}원`,
    "입금 확인 후 관리자 > 중복 등록권(유료 이용권)에서 승인해주세요.",
  ].join("\n"));
  refresh();
}

export async function requestMonthlyMembership() {
  const user = await getCurrentUser();
  if (!user || user.status === "blocked" || !supabaseConfigured()) return;
  const { data, error } = await membershipOrders()
    .insert({ user_id: user.id, plan: "monthly_10", amount_won: MONTHLY_PRICE }).select("id").single();
  if (error?.code === "23505") return refresh();
  if (error) throw error;
  await notifyAdmin("[더홍보] 월간권 입금 확인 요청", [
    `입금자명: 월간${data.id}`,
    `금액: ${MONTHLY_PRICE.toLocaleString("ko-KR")}원`,
    "입금 확인 후 관리자 > 중복 등록권(유료 이용권)에서 승인해주세요.",
  ].join("\n"));
  refresh();
}

/** 입금 전 신청 취소 (본인) */
export async function cancelMembershipRequest() {
  const user = await getCurrentUser();
  if (!user || !supabaseConfigured()) return;
  const { error } = await membershipOrders().update({ rejected_at: new Date().toISOString() })
    .eq("user_id", user.id).is("approved_at", null).is("rejected_at", null);
  if (error) throw error;
  refresh();
}

export async function approveMembership(form: FormData) {
  await requireAdmin();
  const id = orderId(form);
  if (!id || !supabaseConfigured()) return;
  const { error } = await getAdminClient().rpc("approve_membership_order", { p_id: id });
  if (error) throw error;
  refresh();
}

export async function rejectMembership(form: FormData) {
  await requireAdmin();
  const id = orderId(form);
  if (!id || !supabaseConfigured()) return;
  const { error } = await membershipOrders().update({ rejected_at: new Date().toISOString() })
    .eq("id", id).is("approved_at", null).is("rejected_at", null);
  if (error) throw error;
  refresh();
}

/** 이용권 종료 처리. 금액 반환은 운영자가 계좌이체로 별도 처리합니다. */
export async function refundMembership(form: FormData) {
  await requireAdmin();
  const id = orderId(form);
  if (!id || !supabaseConfigured()) return;
  const { data, error } = await getAdminClient().rpc("refund_membership_order", { p_id: id });
  if (error) throw error;
  if (data === "later_order") throw new Error("뒤에 이어 붙은 이용권이 있어요. 마지막 이용권부터 환불 처리해주세요.");
  refresh();
}
