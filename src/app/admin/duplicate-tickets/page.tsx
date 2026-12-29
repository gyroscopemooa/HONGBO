import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { duplicateTickets, renewalTickets } from "@/lib/duplicate-tickets";
import { supabaseConfigured } from "@/lib/env";
import { approveDuplicateTicket, approveRenewalTicket } from "@/app/duplicate-tickets/actions";
import { approveMembership, refundMembership, rejectMembership } from "@/app/paid-items/all-in-one/actions";
import { membershipOrders, PLAN_DEPOSITOR_PREFIX, type MembershipPlan } from "@/lib/membership";
import { getAdminClient } from "@/lib/supabase/admin";
import { buildHref } from "@/lib/listing";
import { formatDate } from "@/lib/utils";
import { approveReferralTicket } from "@/app/paid-items/referral/actions";
import { referralTickets } from "@/lib/referral-tickets";

type Buyer = { id: string; nickname: string; email: string | null };
type BuyerPost = { id: number; title: string; author_id: string; status: string };

/** 신청자별 회원 정보와 작성 글. 이용권은 글이 아니라 계정에 지급됩니다. */
async function loadBuyers(ids: string[]) {
  const buyers = new Map<string, Buyer>();
  const posts = new Map<string, BuyerPost[]>();
  if (!ids.length) return { buyers, posts };
  const db = getAdminClient();
  const [profiles, written] = await Promise.all([
    db.from("profiles").select("id, nickname, email").in("id", ids),
    db.from("posts").select("id, title, author_id, status").in("author_id", ids).order("id", { ascending: false }),
  ]);
  if (profiles.error) throw profiles.error;
  if (written.error) throw written.error;
  for (const row of profiles.data as Buyer[]) buyers.set(row.id, row);
  for (const row of written.data as BuyerPost[]) posts.set(row.author_id, [...(posts.get(row.author_id) ?? []), row]);
  return { buyers, posts };
}

function BuyerInfo({ userId, createdAt, buyers, posts }: { userId: string; createdAt?: string } & Awaited<ReturnType<typeof loadBuyers>>) {
  const buyer = buyers.get(userId);
  const written = posts.get(userId) ?? [];
  const all = buildHref("/admin/posts", { author: userId });
  return (
    <div className="w-full min-w-0 break-words text-sm text-muted">
      <p>
        신청자 <Link href={all} prefetch={false} className="font-bold text-brand-dark underline underline-offset-2">{buyer?.nickname ?? "알 수 없음"}</Link>
        {" · "}{buyer?.email ?? "이메일 없음"}{createdAt ? ` · 신청일 ${formatDate(createdAt)}` : ""}
      </p>
      {written.length === 0 ? <p>작성한 글이 없어요.</p> : (
        <ul>
          {written.slice(0, 3).map((post) => (
            <li key={post.id}>
              글: <Link href={`/post/${post.id}`} prefetch={false} className="underline underline-offset-2">{post.title}</Link>
              {post.status !== "active" ? " (비공개·만료)" : ""}
            </li>
          ))}
          {written.length > 3 && <li><Link href={all} prefetch={false} className="underline underline-offset-2">외 {written.length - 3}개 더 보기</Link></li>}
        </ul>
      )}
    </div>
  );
}

export default async function AdminDuplicateTicketsPage() {
  await requireAdmin();
  if (!supabaseConfigured()) return <p>Supabase 연결이 필요합니다.</p>;
  const { data, error } = await duplicateTickets().select("id, amount_won, user_id, created_at")
    .is("approved_at", null).order("id");
  if (error) throw error;
  const { data: renewals, error: renewalError } = await renewalTickets().select("id, amount_won, user_id")
    .is("approved_at", null).order("id");
  if (renewalError) throw renewalError;
  const { data: referrals, error: referralError } = await referralTickets().select("id, amount_won, user_id, created_at")
    .is("approved_at", null).order("id");
  if (referralError && referralError.code !== "PGRST205" && referralError.code !== "42P01") throw referralError;
  const { data: orders, error: orderError } = await membershipOrders()
    .select("id, plan, user_id, amount_won, approved_at, starts_at, ends_at, bump_quota, bump_used, rejected_at, refunded_at, created_at")
    .is("rejected_at", null).order("id", { ascending: false }).limit(50);
  const tableMissing = orderError?.code === "PGRST205" || orderError?.code === "42P01";
  if (orderError && !tableMissing) throw orderError;
  const memberships = tableMissing ? [] : orders ?? [];
  const people = await loadBuyers([...new Set(
    [...data, ...renewals, ...(referrals ?? []), ...memberships].map((row) => String(row.user_id)),
  )]);
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">올인원·월간권</h2>
      {tableMissing && <p>올인원 테이블이 없어요. 마이그레이션 20261217090000을 먼저 적용해주세요.</p>}
      {memberships.length === 0 && !tableMissing && <p>신청 내역이 없어요.</p>}
      {memberships.map((order) => (
        <div key={order.id} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
          <span>
            {order.plan === "monthly_10" ? "월간권" : "올인원"} · 입금자명 {PLAN_DEPOSITOR_PREFIX[order.plan as MembershipPlan]}{order.id} · {order.amount_won.toLocaleString("ko-KR")}원
            {order.approved_at
              ? ` · ${formatDate(order.starts_at!)} ~ ${formatDate(order.ends_at!)}${order.plan === "all_in_one" ? ` · 포함 끌올 ${order.bump_used}/${order.bump_quota}` : ""}${order.refunded_at ? " · 환불 종료" : ""}`
              : " · 입금 확인 대기"}
          </span>
          {!order.approved_at && (
            <>
              <form action={approveMembership}><input type="hidden" name="id" value={order.id} /><button className="btn btn-outline btn-sm">입금 확인 및 30일 적용</button></form>
              <form action={rejectMembership}><input type="hidden" name="id" value={order.id} /><button className="btn btn-outline btn-sm">신청 거절</button></form>
            </>
          )}
          {order.approved_at && !order.refunded_at && (
            <form action={refundMembership}><input type="hidden" name="id" value={order.id} /><button className="btn btn-outline btn-sm">환불 종료 처리</button></form>
          )}
          <BuyerInfo userId={order.user_id} createdAt={order.created_at} {...people} />
        </div>
      ))}
      <h2 className="text-xl font-bold">중복 등록권 입금 확인</h2>
      {data.length === 0 && <p>입금 확인 대기 건이 없어요.</p>}
      {data.map((ticket) => (
        <form key={ticket.id} action={approveDuplicateTicket} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
          <input type="hidden" name="id" value={ticket.id} />
          <span>입금자명 중복{ticket.id} · {ticket.amount_won.toLocaleString("ko-KR")}원</span>
          <button className="btn btn-outline btn-sm">입금 확인 및 1장 지급</button>
          <BuyerInfo userId={ticket.user_id} createdAt={ticket.created_at} {...people} />
        </form>
      ))}
      <h2 className="text-xl font-bold">추천인 코드 글 허용권 입금 확인</h2>
      {!referrals?.length && <p>입금 확인 대기 건이 없어요.</p>}
      {referrals?.map((ticket) => (
        <form key={ticket.id} action={approveReferralTicket} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
          <input type="hidden" name="id" value={ticket.id} />
          <span>입금자명 추천{ticket.id} · {ticket.amount_won.toLocaleString("ko-KR")}원</span>
          <button className="btn btn-outline btn-sm">입금 확인 및 1장 지급</button>
          <BuyerInfo userId={ticket.user_id} createdAt={ticket.created_at} {...people} />
        </form>
      ))}
      <h2 className="text-xl font-bold">다시 홍보 이용권 입금 확인</h2>
      {renewals.length === 0 && <p>입금 확인 대기 건이 없어요.</p>}
      {renewals.map((ticket) => (
        <form key={ticket.id} action={approveRenewalTicket} className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
          <input type="hidden" name="id" value={ticket.id} />
          <span>입금자명 끌올{ticket.id} · {ticket.amount_won.toLocaleString("ko-KR")}원</span>
          <button className="btn btn-outline btn-sm">입금 확인 및 5회 지급</button>
          <BuyerInfo userId={ticket.user_id} {...people} />
        </form>
      ))}
    </section>
  );
}
