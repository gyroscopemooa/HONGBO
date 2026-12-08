import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AD_BANK } from "@/lib/ads";
import { duplicateTickets, DUPLICATE_TICKET_PRICE, renewalTickets, RENEWAL_TICKET_PRICE } from "@/lib/duplicate-tickets";
import { supabaseConfigured } from "@/lib/env";
import { issueTestDuplicateTicket, requestDuplicateTicket, requestRenewalTicket } from "./actions";

export const metadata = { title: "중복 등록권", robots: { index: false, follow: false } };

export default async function DuplicateTicketsPage({ searchParams }: { searchParams: Promise<{ item?: string | string[] }> }) {
  const user = await getCurrentUser();
  if (!user) {
    const renewal = (await searchParams).item === "renewal";
    const next = renewal ? "/duplicate-tickets?item=renewal#renewal" : "/duplicate-tickets";
    redirect(`/auth?next=${encodeURIComponent(next)}`);
  }
  if (!supabaseConfigured() || user.status === "blocked") {
    return <main className="wrap py-8">현재 중복 등록권을 신청할 수 없어요.</main>;
  }
  const { data: tickets, error } = await duplicateTickets().select("id, amount_won, approved_at")
    .eq("user_id", user.id).is("consumed_at", null).order("id");
  if (error) throw error;
  const pending = tickets.find((ticket) => !ticket.approved_at);
  const ready = tickets.filter((ticket) => ticket.approved_at).length;
  const { data: renewals, error: renewalError } = await renewalTickets().select("id, amount_won, approved_at, remaining")
    .eq("user_id", user.id).gt("remaining", 0);
  if (renewalError) throw renewalError;
  const pendingRenewal = renewals.find((ticket) => !ticket.approved_at);
  const renewalBalance = renewals.reduce((total, ticket) => total + (ticket.approved_at ? ticket.remaining : 0), 0);
  return (
    <main className="wrap max-w-2xl space-y-4 py-8">
      <h1 className="text-2xl font-black">중복 등록권</h1>
      <p>같은 링크와 본문의 홍보글도 1장으로 1개 추가 등록할 수 있어요. 등록이 완료되면 차감돼요.</p>
      <p className="font-bold">보유 {ready}장 · 1장 {DUPLICATE_TICKET_PRICE.toLocaleString("ko-KR")}원</p>
      {pending ? (
        <section className="space-y-2 rounded-xl border border-line p-4">
          <h2 className="font-bold">입금 확인 대기</h2>
          <p>{AD_BANK.bank} {AD_BANK.number} ({AD_BANK.holder})</p>
          <p>입금 금액 {pending.amount_won.toLocaleString("ko-KR")}원 · 입금자명 중복{pending.id}</p>
          <p>운영자가 입금을 확인하면 등록권이 지급돼요.</p>
        </section>
      ) : (
        <form action={requestDuplicateTicket}>
          <button className="btn btn-primary">계좌이체로 1장 구매 신청</button>
        </form>
      )}
      {user.isAdmin && (
        <form action={issueTestDuplicateTicket}>
          <button className="btn btn-outline">내 계정에 테스트 등록권 1장 발급</button>
        </form>
      )}
      <p>작성 탭이 열려 있다면 그 탭으로 돌아가 등록을 다시 눌러주세요.</p>
      <Link href="/write" className="underline">홍보글 작성</Link>
      <section id="renewal" className="space-y-3 border-t border-line pt-4">
        <h2 className="text-xl font-bold">다시 홍보 이용권</h2>
        <p>게시물당 무료 10회를 모두 사용한 뒤 쓸 수 있어요. 이용권은 계정에 적립되고, 다시 홍보가 완료되면 1회가 차감돼요.</p>
        <p className="font-bold">남은 유료 {renewalBalance}회 · 5회권 {RENEWAL_TICKET_PRICE.toLocaleString("ko-KR")}원</p>
        {pendingRenewal ? (
          <div className="space-y-2 rounded-xl border border-line p-4">
            <p>{AD_BANK.bank} {AD_BANK.number} ({AD_BANK.holder})</p>
            <p>입금 금액 {pendingRenewal.amount_won.toLocaleString("ko-KR")}원 · 입금자명 끌올{pendingRenewal.id}</p>
            <p>운영자가 입금을 확인하면 5회가 지급돼요.</p>
          </div>
        ) : (
          <form action={requestRenewalTicket}>
            <button className="btn btn-primary">계좌이체로 5회권 구매 신청</button>
          </form>
        )}
        <Link href="/mypage" className="underline">내 홍보로 돌아가기</Link>
      </section>
    </main>
  );
}
