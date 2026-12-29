"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export type BragView = { id: string; name: string; subject: string; message: string; link: string | null };

const SHOW_MS = 6000;
const GAP_MS = 2500;

/** 승인된 성과 자랑을 한 건씩 나타났다 사라지게 보여줍니다. 높이를 고정해 아래 화면이 밀리지 않습니다. */
export function BragTicker({ items }: { items: BragView[] }) {
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (items.length === 0) return;
    if (!visible) {
      const t = setTimeout(() => setVisible(true), GAP_MS);
      return () => clearTimeout(t);
    }
    if (paused) return;
    const t = setTimeout(() => {
      // 움직임 줄이기 설정에서는 사라지지 않고 내용만 바꿉니다.
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) setVisible(false);
      setIndex((i) => i + 1);
    }, SHOW_MS);
    return () => clearTimeout(t);
  }, [items.length, visible, paused, index]);

  // 사라지는 동안에는 직전 사연을 그대로 두어 글자가 먼저 바뀌지 않게 합니다.
  const [shown, setShown] = useState(0);
  if (visible && shown !== index) setShown(index);
  const item = items[shown % Math.max(items.length, 1)];

  const text = item && (
    <span className="line-clamp-2 break-all">
      🎉 <b className="font-extrabold">{item.name} 님</b> · {item.subject} — {item.message}
      {item.link && <span aria-hidden> ↗</span>}
    </span>
  );

  return (
    <section aria-label="성과 자랑" className="wrap pt-3">
      <div className="flex min-h-[52px] items-center gap-3">
        <div
          className="min-w-0 flex-1"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          {item ? (
            <div
              className={`inline-block max-w-full rounded-2xl border border-brand-line bg-brand-soft px-4 py-2 text-[13.5px] leading-snug text-ink transition-all duration-700 ease-out ${
                visible ? "translate-y-0 opacity-100" : "pointer-events-none invisible -translate-y-2 opacity-0"
              }`}
            >
              {item.link ? (
                <a href={item.link} target="_blank" rel="noopener noreferrer nofollow ugc">{text}</a>
              ) : (
                text
              )}
            </div>
          ) : (
            <p className="text-[13.5px] text-muted">📮 매출·가입자·접속자가 늘었나요? 여기에 자랑해 주세요.</p>
          )}
        </div>
        <Link href="/brag" className="shrink-0 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-bold text-ink-2 hover:text-brand">
          나도 자랑하기
        </Link>
      </div>
    </section>
  );
}
