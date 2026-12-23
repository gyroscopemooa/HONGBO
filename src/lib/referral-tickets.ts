import "server-only";
import { supabaseConfigured } from "./env";
import { getAdminClient } from "./supabase/admin";

export const REFERRAL_TICKET_PRICE = 4900;

export function referralTickets() {
  return getAdminClient().from("referral_post_tickets");
}

const missingTable = (code?: string) => code === "PGRST205" || code === "42P01";

export async function availableReferralTicket(userId: string): Promise<number | null> {
  if (!supabaseConfigured()) return null;
  const { data, error } = await referralTickets().select("id")
    .eq("user_id", userId).not("approved_at", "is", null).is("consumed_at", null)
    .order("id").limit(1).maybeSingle();
  if (missingTable(error?.code)) return null;
  if (error) throw error;
  return data ? Number(data.id) : null;
}

/** 이 글에 이미 허용권을 썼는지 */
export async function hasReferralTicketPost(postId: number): Promise<boolean> {
  if (!supabaseConfigured()) return false;
  const { data, error } = await referralTickets().select("id").eq("post_id", postId).limit(1);
  if (missingTable(error?.code)) return false;
  if (error) throw error;
  return !!data?.length;
}

/** 사용 처리를 먼저 잡아 같은 이용권이 두 번 쓰이지 않게 합니다. */
export async function claimReferralTicket(userId: string, id: number): Promise<boolean> {
  if (!supabaseConfigured() || !Number.isSafeInteger(id) || id < 1) return false;
  const { data, error } = await referralTickets().update({ consumed_at: new Date().toISOString() })
    .eq("id", id).eq("user_id", userId).not("approved_at", "is", null).is("consumed_at", null).select("id");
  if (missingTable(error?.code)) return false;
  if (error) throw error;
  return !!data?.length;
}

export async function finishReferralTicket(id: number, postId: number | null) {
  // postId 가 없으면 등록 실패이므로 이용권을 되돌립니다.
  const { error } = await referralTickets().update(postId === null ? { consumed_at: null } : { post_id: postId }).eq("id", id);
  if (error) throw error;
}
