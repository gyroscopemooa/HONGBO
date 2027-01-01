"use client";

import Link from "next/link";
import { Fragment, useEffect, useState } from "react";

export type BragView = { id: string; name: string; subject: string; message: string; link: string | null };

const FIRST_MS = 500;
const SHOW_MS = 3000;
const LEAVE_MS = 400;
const GAP_MS = 800;
const MAX_PER_VISIT = 5;

const NEON = ["#39ff14", "#ff2bd6", "#fff200", "#00f0ff", "#ff7a00"];

/** 글자를 하나씩 형광색으로 튀어나오게 합니다. 단어 중간에서는 줄이 바뀌지 않게 묶습니다. */
function NeonText({ text, offset = 0 }: { text: string; offset?: number }) {
  const starts: number[] = [];
  const words = text.split(" ");
  words.reduce((n, word) => {
    starts.push(n);
    return n + Array.from(word).length;
  }, offset);
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>
        {words.map((word, w) => (
          <Fragment key={w}>
            <span className="inline-block whitespace-nowrap">
              {Array.from(word).map((ch, c) => {
                const n = starts[w] + c;
                return (
                  <span key={c} className="hb-neon-char" style={{ color: NEON[n % NEON.length], animationDelay: `${n * 35}ms` }}>
                    {ch}
                  </span>
                );
              })}
            </span>{" "}
          </Fragment>
        ))}
      </span>
    </>
  );
}

/**
 * 승인된 성과 자랑을 배경 없이 형광 글자만 화면 위에 잠깐 띄웁니다.
 * 글자 밖은 그대로 누를 수 있고, 한 번 열 때 최근 5건까지만 보여준 뒤 사라집니다.
 */
export function BragTicker({ items }: { items: BragView[] }) {
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<"wait" | "in" | "out">("wait");
  const [paused, setPaused] = useState(false);
  const count = Math.min(items.length, MAX_PER_VISIT);

  useEffect(() => {
    if (index >= count || (phase === "in" && paused)) return;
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
  }, [count, index, phase, paused]);

  const item = phase !== "wait" && index < count ? items[index] : null;

  const body = item && (
    <>
      <span className="block text-[15px] font-black">
        <NeonText text="🏆 성과 자랑" />
      </span>
      <span className="mt-1 block text-[28px] font-black leading-tight tracking-[-0.03em] sm:text-[40px]">
        <NeonText text={item.message} offset={2} />
      </span>
      <span className="mt-1.5 block text-[16px] font-black sm:text-[19px]">
        <NeonText text={`${item.name} 님 · ${item.subject}`} offset={4} />
      </span>
    </>
  );

  return (
    <>
      {item && (
        <div className="pointer-events-none fixed inset-x-0 top-[96px] z-[60] flex justify-center px-4 sm:top-[130px]">
          <div
            key={item.id}
            role="status"
            aria-label="성과 자랑"
            className={`hb-neon flex max-w-[640px] flex-col items-center gap-3 break-all text-center ${phase === "out" ? "hb-brag-out" : ""}`}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            {item.link ? (
              <a href={item.link} target="_blank" rel="noopener noreferrer nofollow ugc" className="pointer-events-auto block">{body}</a>
            ) : (
              <div className="pointer-events-auto">{body}</div>
            )}
            <Link href="/brag" className="pointer-events-auto text-[15px] font-black underline underline-offset-4" style={{ color: NEON[0] }}>
              나도 성과 자랑하기 →
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
