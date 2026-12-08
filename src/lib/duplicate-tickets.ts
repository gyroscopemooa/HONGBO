import "server-only";
import { supabaseConfigured } from "./env";
import { getAdminClient } from "./supabase/admin";

export const DUPLICATE_TICKET_PRICE = 4900;
export const RENEWAL_TICKET_PRICE = 1900;

export function renewalTickets() {
  return getAdminClient().from("post_renewal_tickets");
}

export function duplicateTickets() {
  return getAdminClient().from("duplicate_post_tickets");
}

export async function availableDuplicateTicket(userId: string): Promise<number | null> {
  if (!supabaseConfigured()) return null;
  const { data, error } = await duplicateTickets().select("id")
    .eq("user_id", userId).not("approved_at", "is", null).is("consumed_at", null)
    .order("id").limit(1).maybeSingle();
  if (error) throw error;
  return data ? Number(data.id) : null;
}

export async function hasDuplicateTicketPost(ids: number[]): Promise<boolean> {
  if (!supabaseConfigured()) return false;
  const { data, error } = await duplicateTickets().select("id").in("post_id", ids).limit(1);
  if (error?.code === "PGRST205" || error?.code === "42P01") return false;
  if (error) throw error;
  return !!data?.length;
}
