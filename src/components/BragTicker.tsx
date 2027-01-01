"use client";

import Link from "next/link";
import { Fragment, useEffect, useState } from "react";
import { BragFireworks } from "./BragFireworks";

export type BragView = { id: string; name: string; subject: string; message: string; link: string | null };

const FIRST_MS = 500;
const SHOW_MS = 3600;
const LEAVE_MS = 400;
const GAP_MS = 800;
const MAX_PER_VISIT = 5;
const HIDE_KEY = "hb_brag_hide";

const today = () => new Date().toLocaleDateString("sv-SE");

/** 저장소를 쓸 수 없는 브라우저에서는 그냥 보여줍니다. */
function hiddenToday() {
  try {
    return localStorage.getItem(HIDE_KEY) === today();
  } catch {
    return false;
  }
}


/** 글자에 하나씩 불이 붙듯 켜지게 합니다. 단어 중간에서는 줄이 바뀌지 않게 묶습니다. */
function PastelText({ text, offset = 0 }: { text: string; offset?: number }) {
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
                  <span key={c} className="hb-spark-char" style={{ animationDelay: `${n * 45}ms` }}>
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
 * 승인된 성과 자랑을 배경 없이 폭죽과 빛나는 글씨를 화면 위에 잠깐 띄웁니다.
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
      if (phase === "wait" && hiddenToday()) setIndex(count);
      else if (phase === "wait") setPhase("in");
      else if (phase === "in") setPhase("out");
      else {
        setPhase("wait");
        setIndex((i) => i + 1);
      }
    }, delay);
    return () => clearTimeout(t);
  }, [count, index, phase, paused]);

  const hideToday = () => {
    try {
      localStorage.setItem(HIDE_KEY, today());
    } catch {
      /* 저장하지 못해도 지금 화면에서는 닫습니다. */
    }
    setPhase("wait");
    setIndex(count);
  };

  const item = phase !== "wait" && index < count ? items[index] : null;

  const body = item && (
    <>
      <span className="hb-glow-cyan block text-[15px] font-black">
        <PastelText text="🏆 성과 자랑" />
      </span>
      <span className="hb-glow-gold mt-1 block text-[28px] font-black leading-tight tracking-[-0.03em] sm:text-[40px]">
        <PastelText text={item.message} offset={2} />
      </span>
      <span className="hb-glow-pink mt-1.5 block text-[16px] font-black sm:text-[19px]">
        <PastelText text={`${item.name} 님 · ${item.subject}`} offset={4} />
      </span>
    </>
  );

  return (
    <>
      {item && (
        <div className="pointer-events-none fixed inset-x-0 top-[60px] z-[60] flex h-[360px] items-center justify-center px-4 sm:top-[76px]">
          <div key={`fx-${item.id}`} className={`hb-night absolute inset-y-0 left-1/2 w-[max(150vw,900px)] max-w-[900px] min-w-[620px] -translate-x-1/2 ${phase === "out" ? "hb-brag-out" : ""}`}>
            <BragFireworks />
          </div>
          <div
            key={item.id}
            role="status"
            aria-label="성과 자랑"
            className={`relative flex max-w-[640px] flex-col items-center gap-3 break-all text-center ${phase === "out" ? "hb-brag-out" : ""}`}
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
            <Link href="/brag" className="pointer-events-auto text-[15px] font-black underline underline-offset-4" style={{ color: "#fff1c2" }}>
              나도 성과 자랑하기 →
            </Link>
            <button type="button" onClick={hideToday} className="pointer-events-auto rounded-full border border-white/30 bg-black/40 px-3.5 py-1.5 text-[12.5px] font-bold text-white/85 hover:bg-black/60">
              오늘 하루 안 보기
            </button>
          </div>
        </div>
      )}
    </>
  );
}
