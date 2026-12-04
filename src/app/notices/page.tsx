import type { Metadata } from "next";
import { NoticeAccordion } from "@/components/NoticeAccordion";
import { store } from "@/lib/store";

export const metadata: Metadata = {
  title: "공지사항",
  alternates: { canonical: "/notices" },
};

export default async function NoticesPage() {
  const notices = await store.listNotices();
  return (
    <section className="notice-page wrap max-w-[820px] py-6 sm:py-10" aria-labelledby="notices-heading">
      <h1 id="notices-heading" className="mb-5 text-[26px] font-black tracking-[-0.045em] sm:mb-6 sm:text-[34px]">공지사항</h1>
      {notices.length === 0 ? (
        <p className="rounded-xl border border-line py-10 text-center text-sm text-muted">등록된 공지사항이 없어요.</p>
      ) : (
        <NoticeAccordion notices={notices} />
      )}
    </section>
  );
}
