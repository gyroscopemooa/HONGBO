import Link from "next/link";
import { redirect } from "next/navigation";
import { AD_BANK } from "@/lib/ads";
import { getCurrentUser } from "@/lib/auth";
import { supabaseConfigured } from "@/lib/env";
import { REFERRAL_TICKET_PRICE, referralTickets } from "@/lib/referral-tickets";
import { requestReferralTicket } from "./actions";

export const metadata = { title: "추천인 코드 글 허용권", robots: { index: false, follow: false } };

export default async function ReferralTicketPage() {
  const user = await getCurrentUser();
  if (!user) redirect(`/auth?next=${encodeURIComponent("/paid-items/referral")}`);
  if (!supabaseConfigured() || user.status === "blocked") {
    return <main className="wrap py-8">현재 허용권을 신청할 수 없어요.</main>;
  }
  const { data: tickets, error } = await referralTickets().select("id, amount_won, approved_at")
    .eq("user_id", user.id).is("consumed_at", null).order("id");
  if (error?.code === "PGRST205" || error?.code === "42P01") {
    return <main className="wrap py-8">추천인 코드 글 허용권은 준비 중이에요. 잠시 후 다시 확인해주세요.</main>;
  }
  if (error) throw error;
  const pending = tickets.find((ticket) => !ticket.approved_at);
  const ready = tickets.filter((ticket) => ticket.approved_at).length;

  return (
    <main className="wrap max-w-2xl space-y-4 py-8">
      <h1 className="text-2xl font-black">추천인 코드 글 허용권</h1>
      <p>추천인·초대·가입 코드나 추천 링크가 들어간 홍보글은 허용권이 있어야 등록할 수 있어요. 1장으로 글 1개이며, 등록이 완료되면 차감돼요. 같은 글을 수정할 때는 다시 차감하지 않아요.</p>
      <p className="text-sm text-muted">허용권이 있어도 운영정책을 위반한 글은 숨김·차단될 수 있어요.</p>
      <p className="font-bold">보유 {ready}장 · 1장 {REFERRAL_TICKET_PRICE.toLocaleString("ko-KR")}원</p>
      {pending ? (
        <section className="space-y-2 rounded-xl border border-line p-4">
          <h2 className="font-bold">입금 확인 대기</h2>
          <p>{AD_BANK.bank} {AD_BANK.number} ({AD_BANK.holder})</p>
          <p>입금 금액 {pending.amount_won.toLocaleString("ko-KR")}원 · 입금자명 추천{pending.id}</p>
          <p>운영자가 입금을 확인하면 허용권이 지급돼요.</p>
        </section>
      ) : (
        <form action={requestReferralTicket}>
          <button className="btn btn-primary">계좌이체로 1장 구매 신청</button>
        </form>
      )}
      <p>작성 탭이 열려 있다면 그 탭으로 돌아가 등록을 다시 눌러주세요.</p>
      <Link href="/write" className="underline">홍보글 작성</Link>
    </main>
  );
}
