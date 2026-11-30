"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronDown, Trophy } from "lucide-react";
import type { DailyRankEntry } from "@/lib/daily-ranking";
import { buildHref } from "@/lib/listing";
import { cn } from "@/lib/utils";

type Props = { title: string; entries: DailyRankEntry[] | null; today: string; date: string; basePath: string; params: Record<string, string | undefined>; initiallyOpen: boolean };

export function CategoryRanking({ title, entries, today, date, basePath, params, initiallyOpen }: Props) {
  const [open, setOpen] = useState(initiallyOpen);
  const [more, setMore] = useState(false);
  const [index, setIndex] = useState(0);
  const count = Math.min(entries?.length ?? 0, 5);
  useEffect(() => {
    if (open || count < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.matchMedia("(min-width: 1024px)").matches) return;
    const timer = window.setInterval(() => setIndex(i => (i + 1) % count), 3500);
    return () => window.clearInterval(timer);
  }, [open, count]);
  const preview = entries?.[index % Math.max(1, count)];
  const yesterday = new Date(Date.parse(today + "T00:00:00Z") - 86400000).toISOString().slice(0, 10);
  const label = date === today ? "오늘" : date === yesterday ? "어제" : date;
  const dateHref = (value: string) => buildHref(basePath, { ...params, rankDate: value });
  return (
    <section aria-label={title + " 인기순위"} className="min-w-0 rounded-xl border border-line bg-white p-3 shadow-card sm:p-4">
      <h2 className="hidden items-center gap-2 text-base font-extrabold lg:flex"><Trophy size={17} className="text-brand" aria-hidden /> {title} 인기순위</h2>
      <button type="button" aria-expanded={open} aria-controls="category-ranking-details" onClick={() => setOpen(v => !v)} className="flex w-full min-w-0 items-center gap-2 text-left lg:hidden">
        <Trophy size={16} className="shrink-0 text-brand" aria-hidden />
        <span className="shrink-0 text-xs font-extrabold">{label} 인기</span>
        {!open && <span className="min-w-0 flex-1 truncate text-sm">{preview ? (index + 1) + ". " + preview.title : entries === null ? "조회 불가" : date === today ? "집계 중" : "집계된 글 없음"}</span>}
        <ChevronDown size={16} className={cn("ml-auto shrink-0 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      <div id="category-ranking-details" className={cn("mt-3 lg:block", open ? "block" : "hidden")}>
        <div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs">
          {[{ value: today, text: "오늘" }, { value: yesterday, text: "어제" }].map(x => <Link key={x.value} href={dateHref(x.value)} scroll={false} aria-current={date === x.value ? "true" : undefined} className={cn("rounded-md border border-line px-2 py-1.5", date === x.value && "bg-ink text-white")}>{x.text}</Link>)}
          <span className="ml-auto text-muted">{label}</span>
        </div>
        <form action={basePath} method="get" className="mb-3 flex min-w-0 gap-1.5">
          {Object.entries(params).map(([name, value]) => value ? <input key={name} type="hidden" name={name} value={value} /> : null)}
          <input type="date" name="rankDate" aria-label="인기순위 조회 날짜" defaultValue={date} max={today} min="2000-01-01" required className="min-w-0 flex-1 rounded-md border border-line px-1.5 py-1 text-xs" />
          <button type="submit" className="shrink-0 rounded-md border border-line px-2 text-xs font-semibold">조회</button>
        </form>
        {entries === null ? <p className="py-3 text-sm text-muted">순위를 불러오지 못했습니다.</p> : entries.length === 0 ? <p className="py-3 text-sm text-muted">해당 날짜에 집계된 인기글이 없습니다.</p> : (
          <>
            <ol className="space-y-0.5">
              {entries.slice(0, more ? 10 : 5).map((p, i) => <li key={p.id}><Link href={`/post/${p.id}`} className="flex min-w-0 items-center gap-2 rounded-md px-1 py-2 hover:bg-soft"><span className={cn("flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-extrabold", i < 3 ? "bg-brand text-white" : "bg-soft text-muted")}>{i+1}</span><span className="truncate text-sm font-medium">{p.title}</span></Link></li>)}
            </ol>
            {entries.length > 5 && <button type="button" onClick={() => setMore(v => !v)} aria-expanded={more} className="mt-2 w-full rounded-md border border-line py-1.5 text-xs text-muted">{more ? "접기" : "TOP 10 보기"}</button>}
          </>
        )}
        <p className="mt-3 border-t border-line pt-2 text-[11px] leading-relaxed text-muted">한국시간 일간 집계 · 조회 1점, 외부 클릭 3점 · 현재 공개글 기준</p>
      </div>
    </section>
  );
}
