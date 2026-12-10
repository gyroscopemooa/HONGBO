"use server";

import { z } from "zod";
import { requireAdmin } from "@/lib/auth";

const messageSchema = z.object({
  to: z.string().trim().max(254).email(),
  subject: z.string().trim().min(1).max(200).regex(/^[^\r\n]+$/),
  text: z.string().trim().min(1).max(12000),
  requestId: z.string().uuid(),
});

export async function sendSupportMail(values: {
  to: string;
  subject: string;
  text: string;
  requestId: string;
}): Promise<{ ok: boolean; message: string }> {
  const admin = await requireAdmin();
  const parsed = messageSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, message: "받는 주소, 제목과 본문을 확인해주세요." };
  }

  const key = process.env.SUPPORT_RESEND_API_KEY?.trim() || process.env.RESEND_API_KEY?.trim();
  if (!key) return { ok: false, message: "운영 환경에 메일 발송 키가 설정되어 있지 않습니다." };

  const { to, subject, text, requestId } = parsed.data;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `support/${admin.id}/${requestId}`,
      },
      body: JSON.stringify({
        from: "더홍보 운영팀 <support@thehongbo.com>",
        to: [to],
        subject,
        text,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (response.ok) return { ok: true, message: "Resend가 발송 요청을 접수했습니다." };
    if (response.status === 401 || response.status === 403) {
      return { ok: false, message: "Resend 발송 키 또는 발신 도메인 권한을 확인해주세요." };
    }
    if (response.status === 422) {
      return { ok: false, message: "Resend가 발송 요청을 거절했습니다. 받는 주소와 메일 내용을 확인해주세요." };
    }
  } catch {
    // Keep the request ID for a retry when the provider's result is unknown.
  }
  return { ok: false, message: "발송 결과를 확인할 수 없습니다. 내용을 유지한 채 다시 시도해주세요." };
}
