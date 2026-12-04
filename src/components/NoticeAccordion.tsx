"use client";

import { ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { NOTICE_KINDS, parseNoticeTitle, type NoticeKind } from "@/lib/notice";
import type { Notice } from "@/lib/types";
import { cn, formatDate, isWithinWeek } from "@/lib/utils";

const KIND_STYLE: Record<NoticeKind, string> = {
  공지: "bg-brand-soft text-brand-dark",
  업데이트: "bg-[#e6f6ef] text-[#0e7a63]",
  기타: "bg-[#eef0f4] text-muted",
};

/** 구분별로 걸러 보고, 제목을 눌러 내용을 열고 접는 공지 목록 */
export function NoticeAccordion({ notices }: { notices: Notice[] }) {
  const [kind, setKind] = useState<NoticeKind | "전체">("전체");
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    const m = window.location.hash.match(/^#n-(\d+)$/);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 해시 앵커로 공지 열기(마운트 후에만 접근 가능)
    if (m) setOpen(Number(m[1]));
  }, []);

  const items = notices.map((n) => ({ n, ...parseNoticeTitle(n.title) })).filter((x) => kind === "전체" || x.kind === kind);

  return (
    <div className="min-w-0">
      <div className="mb-3 flex flex-wrap gap-1.5 sm:mb-4 sm:gap-2" role="group" aria-label="공지 구분">
        {(["전체", ...NOTICE_KINDS] as const).map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={kind === k}
            onClick={() => setKind(k)}
            className={cn("rounded-full border px-3 py-2 text-[13px] font-bold transition sm:px-3.5 sm:text-sm", kind === k ? "border-brand bg-brand text-white" : "border-line bg-white text-muted hover:border-brand-line")}
          >
            {k}
          </button>
        ))}
      </div>
      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted">이 구분의 글이 없어요.</p>
      ) : (
        <ul className="m-0 list-none divide-y divide-line rounded-xl border border-line bg-white p-0 shadow-card sm:rounded-2xl">
          {items.map(({ n, kind: k, title }) => {
            const isOpen = open === n.id;
            const recent = isWithinWeek(n.publishedAt);
            return (
              <li key={n.id} id={`n-${n.id}`} className="scroll-mt-28">
                <button
                  type="button"
                  id={`notice-trigger-${n.id}`}
                  aria-expanded={isOpen}
                  aria-controls={`notice-body-${n.id}`}
                  onClick={() => setOpen(isOpen ? null : n.id)}
                  className="group grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-xl px-3.5 py-3.5 text-left transition hover:bg-soft/60 sm:px-5 sm:py-4"
                >
                  <span className="flex min-w-0 flex-col gap-1.5">
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      <span className={cn("shrink-0 rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-bold", KIND_STYLE[k])}>{k}</span>
                      {n.isPinned && <span className="shrink-0 text-[11px] font-bold text-brand">상단</span>}
                      {recent && (
                        <time dateTime={n.publishedAt} className="ml-auto shrink-0 text-[11px] tabular-nums text-muted sm:text-xs">
                          {formatDate(n.publishedAt)}
                        </time>
                      )}
                    </span>
                    <span className="min-w-0 text-[15px] leading-snug font-bold text-ink [overflow-wrap:anywhere] sm:text-base">{title}</span>
                  </span>
                  <ChevronDown size={18} aria-hidden className={cn("shrink-0 text-muted transition", isOpen && "rotate-180")} />
                </button>
                <div
                  id={`notice-body-${n.id}`}
                  aria-labelledby={`notice-trigger-${n.id}`}
                  hidden={!isOpen}
                  className="mx-3.5 border-t border-line pt-3 pb-4 sm:mx-5 sm:pt-4 sm:pb-5"
                >
                  {isOpen && <p className="m-0 whitespace-pre-wrap text-[14px] leading-[1.75] text-ink-2 [overflow-wrap:anywhere] sm:text-[15px]">{n.body || "내용이 없어요."}</p>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
