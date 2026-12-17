"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { duplicateTickets, DUPLICATE_TICKET_PRICE, renewalTickets, RENEWAL_TICKET_PRICE } from "@/lib/duplicate-tickets";
import { supabaseConfigured } from "@/lib/env";
import { notifyAdmin } from "@/lib/notify";

export async function requestDuplicateTicket() {
  const user = await getCurrentUser();
  if (!user || user.status === "blocked" || !supabaseConfigured()) return;
  const { data, error } = await duplicateTickets().insert({ user_id: user.id, amount_won: DUPLICATE_TICKET_PRICE }).select("id").single();
  if (error && error.code !== "23505") throw error;
  if (data) await notifyAdmin("[더홍보] 중복 등록권 입금 확인 요청", `입금자명: 중복${data.id}\n금액: ${DUPLICATE_TICKET_PRICE.toLocaleString("ko-KR")}원\n관리자 > 중복 등록권에서 승인해주세요.`);
  revalidatePath("/duplicate-tickets");
}

export async function requestRenewalTicket() {
  const user = await getCurrentUser();
  if (!user || user.status === "blocked" || !supabaseConfigured()) return;
  const { data, error } = await renewalTickets().insert({ user_id: user.id, amount_won: RENEWAL_TICKET_PRICE }).select("id").single();
  if (error && error.code !== "23505") throw error;
  if (data) await notifyAdmin("[더홍보] 끌올 이용권 입금 확인 요청", `입금자명: 끌올${data.id}\n금액: ${RENEWAL_TICKET_PRICE.toLocaleString("ko-KR")}원\n관리자 > 중복 등록권에서 승인해주세요.`);
  revalidatePath("/duplicate-tickets");
}

export async function approveRenewalTicket(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  if (!Number.isSafeInteger(id) || id < 1 || !supabaseConfigured()) return;
  const { error } = await renewalTickets().update({ approved_at: new Date().toISOString() })
    .eq("id", id).is("approved_at", null);
  if (error) throw error;
  revalidatePath("/admin/duplicate-tickets");
  revalidatePath("/duplicate-tickets");
}

export async function issueTestDuplicateTicket() {
  const user = await requireAdmin();
  if (user.status === "blocked" || !supabaseConfigured()) return;
  const { error } = await duplicateTickets().insert({ user_id: user.id, amount_won: 0, approved_at: new Date().toISOString() });
  if (error) throw error;
  revalidatePath("/duplicate-tickets");
}

export async function approveDuplicateTicket(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  if (!Number.isSafeInteger(id) || id < 1 || !supabaseConfigured()) return;
  const { error } = await duplicateTickets().update({ approved_at: new Date().toISOString() })
    .eq("id", id).in("amount_won", [1900, DUPLICATE_TICKET_PRICE]).is("approved_at", null);
  if (error) throw error;
  revalidatePath("/admin/duplicate-tickets");
  revalidatePath("/duplicate-tickets");
}
