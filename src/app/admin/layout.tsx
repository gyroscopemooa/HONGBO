import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { listBrags } from "@/lib/brags";
import { listHeroAds } from "@/lib/hero-ad-store";
import { store } from "@/lib/store";

export const metadata: Metadata = {
  title: "관리자",
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const [stats, pendingAds, pendingHero, pendingBrags] = await Promise.all([
    store.stats(),
    store.listAds({ status: "requested" }).then((l) => l.length, () => 0),
    listHeroAds({ status: "requested" }).then((l) => l.length, () => 0),
    listBrags("pending").then((l) => l.length, () => 0),
  ]);
  const links: Array<[string, string, number?]> = [
    ["/admin", "대시보드"],
    ["/admin/posts", "홍보글"],
    ["/admin/duplicate-tickets", "유료 이용권"],
    ["/admin/appeals", "이의제기"],
    ["/admin/threads", "Threads 홍보"],
    ["/admin/community", "운영자 가이드"],
    ["/admin/talk", "회원 커뮤니티"],
    ["/admin/reports", "신고", stats.openReports],
    ["/admin/feature-requests", "기능 요청"],
    ["/admin/users", "사용자"],
    ["/admin/ads", "광고", pendingAds],
    ["/admin/hero-ads", "슬라이드 광고", pendingHero],
    ["/admin/banners", "배너"],
    ["/admin/brags", "성과 자랑", pendingBrags],
    ["/admin/notices", "공지"],
  ];
  return (
    <div className="wrap py-6 sm:py-8">
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="mr-2 text-[24px] font-black tracking-[-0.04em]">관리자</h1>
        <nav aria-label="관리자 메뉴" className="flex w-full min-w-0 flex-wrap gap-1.5">
          {links.map(([href, label, n]) => (
            <Link key={href} href={href} prefetch={false} className="btn btn-outline btn-sm shrink-0">
              {label}
              {n ? <span className="ml-0.5 rounded-full bg-brand px-1.5 text-[11px] font-bold leading-[18px] text-white">{n}</span> : null}
            </Link>
          ))}
        </nav>
      </div>
      {children}
    </div>
  );
}
