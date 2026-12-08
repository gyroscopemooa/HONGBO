import { requireAdmin } from "@/lib/auth";
import { duplicateTickets, renewalTickets } from "@/lib/duplicate-tickets";
import { supabaseConfigured } from "@/lib/env";
import { approveDuplicateTicket, approveRenewalTicket } from "@/app/duplicate-tickets/actions";

export default async function AdminDuplicateTicketsPage() {
  await requireAdmin();
  if (!supabaseConfigured()) return <p>Supabase 연결이 필요합니다.</p>;
  const { data, error } = await duplicateTickets().select("id, amount_won")
    .is("approved_at", null).order("id");
  if (error) throw error;
  const { data: renewals, error: renewalError } = await renewalTickets().select("id, amount_won")
    .is("approved_at", null).order("id");
  if (renewalError) throw renewalError;
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">중복 등록권 입금 확인</h2>
      {data.length === 0 && <p>입금 확인 대기 건이 없어요.</p>}
      {data.map((ticket) => (
        <form key={ticket.id} action={approveDuplicateTicket} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
          <input type="hidden" name="id" value={ticket.id} />
          <span>입금자명 중복{ticket.id} · {ticket.amount_won.toLocaleString("ko-KR")}원</span>
          <button className="btn btn-outline btn-sm">입금 확인 및 1장 지급</button>
        </form>
      ))}
      <h2 className="text-xl font-bold">다시 홍보 이용권 입금 확인</h2>
      {renewals.length === 0 && <p>입금 확인 대기 건이 없어요.</p>}
      {renewals.map((ticket) => (
        <form key={ticket.id} action={approveRenewalTicket} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
          <input type="hidden" name="id" value={ticket.id} />
          <span>입금자명 끌올{ticket.id} · {ticket.amount_won.toLocaleString("ko-KR")}원</span>
          <button className="btn btn-outline btn-sm">입금 확인 및 5회 지급</button>
        </form>
      ))}
    </section>
  );
}
