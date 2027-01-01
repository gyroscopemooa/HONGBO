"use client";

import Link from "next/link";
import { X } from "lucide-react";
import { useEffect, useState } from "react";

export type BragView = { id: string; name: string; subject: string; message: string; link: string | null };

const FIRST_MS = 600;
const SHOW_MS = 6500;
const LEAVE_MS = 700;
const GAP_MS = 1500;
const MAX_PER_VISIT = 5;

const SPARKS = [
  ["🎉", "-46vw", "-30px"],
  ["✨", "-130px", "70px"],
  ["🎊", "150px", "60px"],
  ["⭐", "190px", "-20px"],
  ["✨", "-180px", "-10px"],
  ["🎉", "60px", "100px"],
] as const;

/**
 * 승인된 성과 자랑을 화면 위에 겹쳐서 날아 들어왔다가 사라지게 보여줍니다.
 * 카드 밖은 그대로 누를 수 있고, 한 번 열 때 최근 5건까지만 보여준 뒤 사라집니다.
 */
export function BragTicker({ items }: { items: BragView[] }) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"wait" | "in" | "out">("wait");
  const [paused, setPaused] = useState(false);
  const [closed, setClosed] = useState(false);
  const count = Math.min(items.length, MAX_PER_VISIT);

  useEffect(() => {
    if (closed || index >= count || (phase === "in" && paused)) return;
    const delay = phase === "in" ? SHOW_MS : phase === "out" ? LEAVE_MS : index === 0 ? FIRST_MS : GAP_MS;
    const t = setTimeout(() => {
      if (phase === "wait") setPhase("in");
      else if (phase === "in") setPhase("out");
      else {
        setPhase("wait");
        setIndex((i) => i + 1);
      }
    }, delay);
    return () => clearTimeout(t);
  }, [closed, count, index, phase, paused]);

  const item = !closed && phase !== "wait" && index < count ? items[index] : null;

  const body = item && (
    <>
      <span className="block text-[12px] font-bold tracking-wide text-[#ffe38a]">🏆 성과 자랑</span>
      <span className="mt-1 block break-all text-[19px] font-black leading-snug tracking-[-0.03em] sm:text-[22px]">{item.message}</span>
      <span className="mt-1.5 block break-all text-[13.5px] font-semibold text-white/85">
        {item.name} 님 · {item.subject}
        {item.link && <span aria-hidden> ↗</span>}
      </span>
    </>
  );

  return (
    <>
      {item && (
        <div className="pointer-events-none fixed inset-x-0 top-[76px] z-[60] flex justify-center px-3 sm:top-[92px]">
          <div
            key={item.id}
            role="status"
            aria-label="성과 자랑"
            className={`relative flex w-full max-w-[460px] flex-col items-center gap-2 ${phase === "out" ? "hb-brag-out" : "hb-brag-in"}`}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            {SPARKS.map(([emoji, x, y], i) => (
              <span key={i} aria-hidden className="hb-brag-spark absolute left-1/2 top-8 text-2xl" style={{ "--x": x, "--y": y } as React.CSSProperties}>
                {emoji}
              </span>
            ))}
            <div className="hb-brag-card pointer-events-auto relative w-full overflow-hidden rounded-3xl px-6 py-4 text-center text-white">
              {item.link ? (
                <a href={item.link} target="_blank" rel="noopener noreferrer nofollow ugc" className="block">{body}</a>
              ) : (
                body
              )}
              <button type="button" aria-label="성과 자랑 닫기" onClick={() => setClosed(true)} className="absolute right-2 top-2 z-10 rounded-full p-1.5 text-white/70 hover:bg-white/15 hover:text-white">
                <X size={16} aria-hidden />
              </button>
            </div>
            <Link href="/brag" className="pointer-events-auto rounded-full border border-brand-line bg-white px-5 py-2 text-[13.5px] font-extrabold text-brand shadow-pop">
              나도 성과 자랑하기 →
            </Link>
          </div>
        </div>
      )}
      <div className="wrap flex justify-end pt-2">
        <Link href="/brag" className="text-xs font-bold text-muted hover:text-brand">
          📮 나도 성과 자랑하기
        </Link>
      </div>
    </>
  );
}
