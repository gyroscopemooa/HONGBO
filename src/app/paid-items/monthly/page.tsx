import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AD_BANK } from "@/lib/ads";
import { supabaseConfigured } from "@/lib/env";
import { getMembershipStatus, previewEndsAt, MONTHLY_DAYS, MONTHLY_PRICE, POST_LIMIT_FREE, POST_LIMIT_MONTHLY } from "@/lib/membership";
import { formatDate } from "@/lib/utils";
import { cancelMembershipRequest, requestMonthlyMembership } from "../all-in-one/actions";

export const metadata = { title: "월간권", robots: { index: false, follow: false } };

export default async function MonthlyPage() {
  const user = await getCurrentUser();
  if (!user) redirect(`/auth?next=${encodeURIComponent("/paid-items/monthly")}`);
  if (!supabaseConfigured() || user.status === "blocked") {
    return <main className="wrap py-8">현재 월간권을 신청할 수 없어요.</main>;
  }
  const { current, lastEndsAt, pending } = await getMembershipStatus(user.id, "monthly_10");
  const nextEnd = previewEndsAt(lastEndsAt);
  const price = MONTHLY_PRICE.toLocaleString("ko-KR");
  return (
    <main className="wrap max-w-2xl space-y-4 py-8">
      <h1 className="text-2xl font-black">월간권</h1>
      <p className="font-bold">{MONTHLY_DAYS}일 {price}원 · 계좌이체 · 자동 결제 없음</p>
      <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed">
        <li>홍보글 동시 공개 최대 {POST_LIMIT_MONTHLY}개 (무료 계정은 {POST_LIMIT_FREE}개)</li>
        <li>기간이 끝나도 이미 올린 글은 숨기거나 지우지 않아요. 새 글 등록만 무료 한도로 돌아가요.</li>
        <li>다시 홍보 횟수와 중복 등록권은 포함되지 않아요. 필요하면 개별 이용권을 구매해주세요.</li>
      </ul>
      {current && (
        <p className="rounded-xl bg-soft p-3 text-sm">
          이용 중 · 종료 {formatDate(current.ends_at!)} · 동시 공개 최대 {POST_LIMIT_MONTHLY}개
        </p>
      )}
      {pending ? (
        <section className="space-y-2 rounded-xl border border-line p-4">
          <h2 className="font-bold">입금 확인 대기</h2>
          <p>{AD_BANK.bank} {AD_BANK.number} ({AD_BANK.holder})</p>
          <p>입금 금액 {pending.amount_won.toLocaleString("ko-KR")}원 · 입금자명 월간{pending.id}</p>
          <p className="text-sm">운영자가 입금을 확인하면 자동으로 적용돼요. 이용 중이면 현재 종료일 뒤로 {MONTHLY_DAYS}일이 이어 붙고, 승인이 늦어져도 손해가 없어요.</p>
          <form action={cancelMembershipRequest}>
            <button className="btn btn-outline btn-sm">입금 전 신청 취소</button>
          </form>
        </section>
      ) : (
        <form action={requestMonthlyMembership} className="space-y-2">
          <p className="text-sm">
            신청하면 {current || lastEndsAt ? "현재 종료일 뒤로 이어서" : "승인일부터"} {MONTHLY_DAYS}일, 적용 후 종료일은 {formatDate(nextEnd.toISOString())} 무렵이에요.
          </p>
          <button className="btn btn-primary">{current ? "계좌이체로 30일 연장 신청" : "계좌이체로 월간권 신청"}</button>
        </form>
      )}
      <p className="text-sm text-muted">
        입금 전 취소와 환불 기준은 <Link href="/policy#paid-refund" className="underline">유료 이용권 환불 규정</Link>을 확인해주세요.
      </p>
      <Link href="/paid-items" className="underline">유료 아이템으로 돌아가기</Link>
    </main>
  );
}
