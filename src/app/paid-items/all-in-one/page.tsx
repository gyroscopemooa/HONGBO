import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AD_BANK } from "@/lib/ads";
import { supabaseConfigured } from "@/lib/env";
import {
  ALL_IN_ONE_BUMPS, ALL_IN_ONE_DAYS, ALL_IN_ONE_PRICE, DAILY_BUMPS_FREE, DAILY_BUMPS_MEMBER,
  getMembershipStatus, previewEndsAt,
} from "@/lib/membership";
import { formatDate } from "@/lib/utils";
import { cancelMembershipRequest, requestMembership } from "./actions";

export const metadata = { title: "올인원 패키지", robots: { index: false, follow: false } };

export default async function AllInOnePage() {
  const user = await getCurrentUser();
  if (!user) redirect(`/auth?next=${encodeURIComponent("/paid-items/all-in-one")}`);
  if (!supabaseConfigured() || user.status === "blocked") {
    return <main className="wrap py-8">현재 올인원 패키지를 신청할 수 없어요.</main>;
  }
  const { current, lastEndsAt, pending } = await getMembershipStatus(user.id);
  const nextEnd = previewEndsAt(lastEndsAt);
  const price = ALL_IN_ONE_PRICE.toLocaleString("ko-KR");
  return (
    <main className="wrap max-w-2xl space-y-4 py-8">
      <h1 className="text-2xl font-black">올인원 패키지</h1>
      <p className="font-bold">{ALL_IN_ONE_DAYS}일 {price}원 · 계좌이체 · 자동 결제 없음</p>
      <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed">
        <li>다시 홍보 {ALL_IN_ONE_BUMPS}회 포함 (글별 무료 10회를 쓴 글부터 사용, 이용 기간 안에서만 유효)</li>
        <li>계정 하루 다시 홍보 한도 {DAILY_BUMPS_FREE}회에서 {DAILY_BUMPS_MEMBER}회로 확대 (글별 24시간 간격은 그대로)</li>
        <li>중복 등록권 1장 (승인 시 지급, 기간이 끝나도 사용 가능)</li>
      </ul>
      {current && (
        <p className="rounded-xl bg-soft p-3 text-sm">
          이용 중 · 종료 {formatDate(current.ends_at!)} · 포함 다시 홍보 {current.bump_quota - current.bump_used}회 남음
        </p>
      )}
      {pending ? (
        <section className="space-y-2 rounded-xl border border-line p-4">
          <h2 className="font-bold">입금 확인 대기</h2>
          <p>{AD_BANK.bank} {AD_BANK.number} ({AD_BANK.holder})</p>
          <p>입금 금액 {pending.amount_won.toLocaleString("ko-KR")}원 · 입금자명 올인원{pending.id}</p>
          <p className="text-sm">운영자가 입금을 확인하면 자동으로 적용돼요. 이용 중이면 현재 종료일 뒤로 {ALL_IN_ONE_DAYS}일이 이어 붙고, 승인이 늦어져도 손해가 없어요.</p>
          <form action={cancelMembershipRequest}>
            <button className="btn btn-outline btn-sm">입금 전 신청 취소</button>
          </form>
        </section>
      ) : (
        <form action={requestMembership} className="space-y-2">
          <p className="text-sm">
            신청하면 {current || lastEndsAt ? "현재 종료일 뒤로 이어서" : "승인일부터"} {ALL_IN_ONE_DAYS}일, 적용 후 종료일은 {formatDate(nextEnd.toISOString())} 무렵이에요.
          </p>
          <button className="btn btn-primary">{current ? "계좌이체로 30일 연장 신청" : "계좌이체로 올인원 신청"}</button>
        </form>
      )}
      <p className="text-sm text-muted">
        입금 전 취소와 환불 기준은 <Link href="/policy#paid-refund" className="underline">유료 이용권 환불 규정</Link>을 확인해주세요.
      </p>
      <Link href="/paid-items" className="underline">유료 아이템으로 돌아가기</Link>
    </main>
  );
}
