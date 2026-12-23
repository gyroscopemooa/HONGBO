"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/env";
import { notifyAdmin } from "@/lib/notify";
import { REFERRAL_TICKET_PRICE, referralTickets } from "@/lib/referral-tickets";

export async function requestReferralTicket() {
  const user = await getCurrentUser();
  if (!user || user.status === "blocked" || !supabaseConfigured()) return;
  const { data, error } = await referralTickets().insert({ user_id: user.id, amount_won: REFERRAL_TICKET_PRICE }).select("id").single();
  if (error && error.code !== "23505") throw error;
  if (data) await notifyAdmin("[더홍보] 추천인 코드 글 허용권 입금 확인 요청", `입금자명: 추천${data.id}\n금액: ${REFERRAL_TICKET_PRICE.toLocaleString("ko-KR")}원\n관리자 > 유료 이용권에서 승인해주세요.`);
  revalidatePath("/paid-items/referral");
}

export async function approveReferralTicket(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  if (!Number.isSafeInteger(id) || id < 1 || !supabaseConfigured()) return;
  const { error } = await referralTickets().update({ approved_at: new Date().toISOString() })
    .eq("id", id).is("approved_at", null);
  if (error) throw error;
  revalidatePath("/admin/duplicate-tickets");
  revalidatePath("/paid-items/referral");
}
