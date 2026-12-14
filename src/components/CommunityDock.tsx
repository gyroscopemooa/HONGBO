"use client";

import { usePathname } from "next/navigation";
import { useRef, useState, type ComponentProps } from "react";
import { CommunityOverviewView } from "./CommunityOverviewView";

type Sections = ComponentProps<typeof CommunityOverviewView>["initial"];

/** Load the public overview only when the visitor opens the dock. */
export function CommunityDock() {
  const pathname = usePathname();
  const [sections, setSections] = useState<Sections | null>(null);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  const loadedAt = useRef(0);

  async function load() {
    if (inFlight.current || Date.now() - loadedAt.current < 60_000) return;
    inFlight.current = true;
    setFailed(false);
    try {
      const response = await fetch("/api/community-overview", { cache: "no-store" });
      if (!response.ok) throw new Error("Community overview unavailable");
      const data: Sections = await response.json();
      setSections(data);
      loadedAt.current = Date.now();
    } catch {
      setFailed(true);
    } finally {
      inFlight.current = false;
    }
  }

  if (pathname === "/admin" || pathname?.startsWith("/admin/")) return null;

  return (
    <details className="community-dock group fixed right-0 top-1/3 z-40" onToggle={(event) => { if (event.currentTarget.open) void load(); }}>
      <summary className="cursor-pointer list-none rounded-l-xl border border-r-0 border-indigo-100 bg-white px-2 py-3 text-xs font-bold text-indigo-600 shadow-card [writing-mode:vertical-rl]">커뮤니티 <span className="group-open:hidden">열기</span><span className="hidden group-open:inline">닫기</span></summary>
      <div className="absolute right-10 top-0 max-h-[60vh] w-[320px] max-w-[calc(100vw-64px)] overflow-auto rounded-xl bg-white shadow-pop">
        {sections && <CommunityOverviewView initial={sections} />}
        {failed ? <p className="p-4 text-sm">잠시 불러오지 못했어요. <button type="button" className="font-bold text-brand" onClick={() => void load()}>다시 시도</button></p> : !sections && <p role="status" className="p-4 text-sm">커뮤니티 불러오는 중…</p>}
      </div>
    </details>
  );
}
