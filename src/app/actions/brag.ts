"use server";

import { ensureAnonId } from "@/lib/anon";
import { getCurrentUser } from "@/lib/auth";
import { createBrag } from "@/lib/brags";
import { notifyAdmin } from "@/lib/notify";
import { rateLimit } from "@/lib/ratelimit";
import { normalizeExternalUrl } from "@/lib/url";

export type BragInput = { name: string; subject: string; message: string; link: string };

const clean = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim();

export async function submitBragAction(input: BragInput): Promise<{ ok: boolean; message: string }> {
  const name = clean(input.name);
  const subject = clean(input.subject);
  const message = clean(input.message);
  const rawLink = clean(input.link);
  if (!name || name.length > 20) return { ok: false, message: "이름(닉네임)을 20자 이내로 적어주세요." };
  if (!subject || subject.length > 30) return { ok: false, message: "서비스·가게 이름을 30자 이내로 적어주세요." };
  if (message.length < 5 || message.length > 60) return { ok: false, message: "자랑 한마디를 5~60자로 적어주세요." };

  let link: string | null = null;
  if (rawLink) {
    const r = normalizeExternalUrl(rawLink);
    if (!r.ok) return { ok: false, message: r.error ?? "링크를 확인해주세요." };
    link = r.url;
  }

  const anonId = await ensureAnonId();
  if (!rateLimit(`brag:${anonId}`, 3, 3_600_000)) return { ok: false, message: "접수가 너무 많아요. 잠시 후 다시 시도해주세요." };

  const user = await getCurrentUser();
  try {
    await createBrag({ name, subject, message, link, reporterId: user?.id ?? null, reporterAnon: anonId });
  } catch (error) {
    console.error("brag submit failed", error);
    return { ok: false, message: "지금은 접수할 수 없어요. 잠시 후 다시 시도해주세요." };
  }
  await notifyAdmin("[더홍보] 새 성과 자랑 접수", `${name} 님 · ${subject}
${message}
${link ?? ""}

승인: /admin/brags`);
  return { ok: true, message: "접수됐어요! 운영자가 확인하고 승인하면 홈 상단에 소개돼요." };
}
