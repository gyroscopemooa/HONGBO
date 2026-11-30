"use client";
import { useState } from "react";
import Link from "next/link";
import { LayoutGrid, PencilLine } from "lucide-react";
import { BENEFITS, CATEGORIES, type CategorySlug } from "@/lib/constants";
import { CategoryIcon } from "./CategoryIcon";

const primary: CategorySlug[] = ["apps","websites","ai-services","services","products","offline","events"];
export function CategoryTiles() {
  const [expanded,setExpanded] = useState(false);
  const first = primary.flatMap(slug => CATEGORIES.filter(c => c.slug === slug));
  const rest = CATEGORIES.filter(c => !primary.includes(c.slug));
  const tile = (c: typeof first[number]) => <Link key={c.slug} href={`/category/${c.slug}`} className="flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-center hover:bg-soft"><span className="flex size-10 items-center justify-center rounded-lg" style={{color:c.color,background:c.tint}}><CategoryIcon slug={c.slug} size={23}/></span><span className="text-[11.5px] font-bold leading-tight sm:text-[13px]">{c.name}</span></Link>;
  return <section aria-label="카테고리 바로가기" className="wrap py-4">
    <div className="mb-2 flex items-center justify-between gap-2"><h2 className="text-sm font-extrabold">카테고리</h2><div className="flex items-center gap-3"><Link href="/posts" className="text-xs font-semibold text-muted">전체보기</Link><Link href="/write" className="inline-flex items-center gap-1 text-xs font-bold text-brand"><PencilLine size={14}/>홍보글 작성</Link></div></div>
    <div>
      <div className="grid grid-cols-4 gap-1 sm:grid-cols-8">{first.map(tile)}<button type="button" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)} className="flex flex-col items-center gap-1 rounded-xl px-1 py-2 text-center hover:bg-soft"><span className="flex size-10 items-center justify-center rounded-lg bg-soft text-muted"><LayoutGrid size={23}/></span><span className="text-[11.5px] font-bold sm:text-[13px]">{expanded ? "접기" : "더보기"}</span></button></div>
      {expanded && <div className="mt-2 grid grid-cols-4 gap-1 border-t border-line pt-2 sm:grid-cols-8">{rest.map(tile)}<Link href="/talk" className="flex items-center justify-center rounded-lg p-2 text-center text-xs font-bold hover:bg-soft">회원 커뮤니티</Link></div>}
    </div>
    <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 border-t border-line pt-3 text-xs font-semibold">{BENEFITS.map(b=><Link key={b.value} href={`/benefit/${b.value}`} className="rounded-full border border-line px-3 py-1.5 hover:text-brand">{b.label}</Link>)}<Link href="/benefit/exclusive" className="rounded-full border border-line px-3 py-1.5 hover:text-brand">더홍보 전용</Link><Link href="/benefit" className="rounded-full border border-line px-3 py-1.5 hover:text-brand">이벤트 모음</Link><Link href="/posts?period=soon" className="rounded-full border border-line px-3 py-1.5 hover:text-brand">마감임박</Link></div>
  </section>;
}
