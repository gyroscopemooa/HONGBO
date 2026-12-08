"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser, requireAdmin } from "@/lib/auth";
import { duplicateTickets, DUPLICATE_TICKET_PRICE, renewalTickets, RENEWAL_TICKET_PRICE } from "@/lib/duplicate-tickets";
import { supabaseConfigured } from "@/lib/env";

export async function requestDuplicateTicket() {
  const user = await getCurrentUser();
  if (!user || user.status === "blocked" || !supabaseConfigured()) return;
  const { error } = await duplicateTickets().insert({ user_id: user.id, amount_won: DUPLICATE_TICKET_PRICE });
  if (error && error.code !== "23505") throw error;
  revalidatePath("/duplicate-tickets");
}

export async function requestRenewalTicket() {
  const user = await getCurrentUser();
  if (!user || user.status === "blocked" || !supabaseConfigured()) return;
  const { error } = await renewalTickets().insert({ user_id: user.id, amount_won: RENEWAL_TICKET_PRICE });
  if (error && error.code !== "23505") throw error;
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
