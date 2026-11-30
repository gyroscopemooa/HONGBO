import { NextResponse, type NextRequest } from "next/server";
import { ensureAnonId, looksLikeBot } from "@/lib/anon";
import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/ratelimit";
import { store } from "@/lib/store";
import type { EventType } from "@/lib/types";

const ALLOWED: EventType[] = ["post_view", "external_click", "search", "write_start", "landing_a", "landing_b"];

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return req.headers.get("sec-fetch-site") !== "cross-site";
  try {
    return new URL(origin).host === req.headers.get("host");
  } catch {
    return false;
  }
}

/** 조회/외부 클릭 등 가벼운 이벤트 수집. 봇·새로고침 도배는 최대한 제외하고 실제 값만 기록합니다. */
export async function POST(req: NextRequest) {
  const noContent = () => new NextResponse(null, { status: 204 });
  if (!sameOrigin(req)) return new NextResponse(null, { status: 403 });
  if (looksLikeBot(req.headers.get("user-agent"))) return noContent();

  let body: { type?: string; postId?: number | string };
  try {
    body = await req.json();
  } catch {
    return new NextResponse(null, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) return new NextResponse(null, { status: 400 });
  const type = body.type as EventType;
  if (!ALLOWED.includes(type)) return new NextResponse(null, { status: 400 });

  const clientIp = req.headers.get("cf-connecting-ip");
  if (clientIp && !rateLimit(`track-ip:${clientIp}`, 180, 60_000)) return noContent();
  const anonId = await ensureAnonId();
  if (!rateLimit(`track:${anonId}`, 90, 60_000)) return noContent();

  const user = await getCurrentUser();

  if (type === "post_view" || type === "external_click") {
    const postId = Number(body.postId);
    if (!Number.isSafeInteger(postId) || postId <= 0) return new NextResponse(null, { status: 400 });
    if (user?.status === "blocked") return noContent();
    await store.recordPostEngagement(type, postId, anonId, user?.id ?? null);
    return noContent();
  }

  await store.recordEvent({ type, anonId, userId: user?.id ?? null });
  return noContent();
}
