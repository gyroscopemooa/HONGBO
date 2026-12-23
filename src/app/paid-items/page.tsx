import type { Metadata } from "next";
import Link from "next/link";
import { DUPLICATE_TICKET_PRICE, RENEWAL_TICKET_PRICE } from "@/lib/duplicate-tickets";
import { ALL_IN_ONE_BUMPS, ALL_IN_ONE_DAYS, ALL_IN_ONE_PRICE, DAILY_BUMPS_MEMBER, MONTHLY_DAYS, MONTHLY_PRICE, POST_LIMIT_ALL_IN_ONE, POST_LIMIT_FREE, POST_LIMIT_MONTHLY } from "@/lib/membership";
import { REFERRAL_TICKET_PRICE } from "@/lib/referral-tickets";

export const metadata: Metadata = {
  title: "유료 아이템",
  description: "더홍보 중복 등록권과 다시 홍보 5회권의 가격과 사용 방법을 확인하세요.",
};

const items = [
  {
    name: "중복 등록권",
    price: DUPLICATE_TICKET_PRICE,
    unit: "1장",
    description: "같은 홍보 대상의 글을 1개 더 등록할 수 있어요. 등록이 완료되면 1장이 차감돼요.",
    href: "/duplicate-tickets",
  },
  {
    name: "끌올 이용권",
    price: RENEWAL_TICKET_PRICE,
    unit: "5회",
    description: "글마다 다시 홍보하기 10회가 무료예요. 무료 횟수를 모두 사용한 글은 이용권으로 다시 홍보할 수 있어요.",
    href: "/duplicate-tickets?item=renewal#renewal",
  },
  {
    name: "추천인 코드 글 허용권",
    price: REFERRAL_TICKET_PRICE,
    unit: "1장",
    description: "추천인·초대·가입 코드나 추천 링크가 들어간 홍보글 1개를 등록할 수 있어요. 등록이 완료되면 1장이 차감돼요.",
    href: "/paid-items/referral",
  },
];

export default function PaidItemsPage() {
  return (
    <main className="wrap max-w-4xl space-y-10 py-8 sm:py-12">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">유료 아이템</h1>

      <section aria-labelledby="single-items" className="space-y-4">
        <h2 id="single-items" className="text-xl font-bold">개별 이용권</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map((item) => (
            <article key={item.name} className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5">
              <h3 className="text-lg font-bold">{item.name}</h3>
              <p className="text-2xl font-black">{item.price.toLocaleString("ko-KR")}원 <span className="text-sm font-medium text-muted">/ {item.unit}</span></p>
              <p className="grow text-sm leading-relaxed text-ink-2">{item.description}</p>
              <Link href={item.href} className="btn btn-primary self-start" aria-label={`${item.name} 구매하기`}>구매하기</Link>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="all-in-one" className="space-y-4">
        <h2 id="all-in-one" className="text-xl font-bold">올인원 패키지</h2>
        <article className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5">
          <p className="text-2xl font-black">{ALL_IN_ONE_PRICE.toLocaleString("ko-KR")}원 <span className="text-sm font-medium text-muted">/ {ALL_IN_ONE_DAYS}일</span></p>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink-2">
            <li>다시 홍보 {ALL_IN_ONE_BUMPS}회 포함, 계정 하루 한도 {DAILY_BUMPS_MEMBER}회로 확대</li>
            <li>홍보글 동시 공개 최대 {POST_LIMIT_ALL_IN_ONE}개</li>
            <li>중복 등록권 1장 포함</li>
            <li>이용 중에 다시 신청하면 현재 종료일 뒤로 {ALL_IN_ONE_DAYS}일이 이어져요. 자동 결제는 없어요.</li>
          </ul>
          <Link href="/paid-items/all-in-one" className="btn btn-primary self-start" aria-label="올인원 패키지 구매하기">구매하기</Link>
        </article>
      </section>

      <section aria-labelledby="monthly-plans" className="space-y-4">
        <h2 id="monthly-plans" className="text-xl font-bold">월간 이용권</h2>
        <article className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-5">
          <h3 className="text-lg font-bold">홍보글 월간권</h3>
          <p className="text-2xl font-black">{MONTHLY_PRICE.toLocaleString("ko-KR")}원 <span className="text-sm font-medium text-muted">/ {MONTHLY_DAYS}일</span></p>
          <ul className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-ink-2">
            <li>홍보글 동시 공개 최대 {POST_LIMIT_MONTHLY}개 (무료는 {POST_LIMIT_FREE}개)</li>
            <li>이용 중에 다시 신청하면 현재 종료일 뒤로 {MONTHLY_DAYS}일이 이어져요. 자동 결제는 없어요.</li>
            <li>기간이 끝나도 이미 올린 글은 숨기거나 지우지 않아요. 새 글 등록만 무료 한도로 돌아가요.</li>
          </ul>
          <Link href="/paid-items/monthly" className="btn btn-primary self-start" aria-label="월간권 구매하기">구매하기</Link>
        </article>
        <p className="text-sm text-muted">올인원 포함 끌올을 모두 쓰면 개별 5회권을 추가로 구매할 수 있어요. 환불 기준은 <Link href="/policy#paid-refund" className="underline">운영정책</Link>에서 확인하세요.</p>
      </section>
    </main>
  );
}
