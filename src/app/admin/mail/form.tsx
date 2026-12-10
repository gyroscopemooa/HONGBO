"use client";

import { useRef, useState, type FormEvent } from "react";
import { sendSupportMail } from "./actions";

export function SupportMailForm() {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string }>();
  const request = useRef<{ draft: string; id: string } | null>(null);
  const sending = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending.current) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    const to = String(data.get("to") ?? "").trim();
    const subject = String(data.get("subject") ?? "").trim();
    const text = String(data.get("text") ?? "").trim();
    const draft = JSON.stringify([to, subject, text]);
    if (request.current?.draft !== draft) {
      request.current = { draft, id: crypto.randomUUID() };
    }

    sending.current = true;
    setPending(true);
    setResult(undefined);
    try {
      const response = await sendSupportMail({ to, subject, text, requestId: request.current.id });
      setResult(response);
      if (response.ok) {
        form.reset();
        request.current = null;
      }
    } catch {
      setResult({ ok: false, message: "발송 결과를 확인할 수 없습니다. 내용을 유지한 채 다시 시도해주세요." });
    } finally {
      sending.current = false;
      setPending(false);
    }
  }

  return (
    <form method="post" onSubmit={submit} className="panel p-5">
      <fieldset disabled={pending} className="space-y-4">
        <p className="text-sm text-muted">보낸사람 <strong>support@thehongbo.com</strong></p>
        <label className="block space-y-1">
          <span className="text-sm font-medium">받는사람</span>
          <input type="email" name="to" maxLength={254} required className="field" />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">제목</span>
          <input name="subject" maxLength={200} required className="field" />
        </label>
        <label className="block space-y-1">
          <span className="text-sm font-medium">본문</span>
          <textarea name="text" rows={12} maxLength={12000} required className="field resize-y" />
        </label>
        <button type="submit" className="btn btn-primary">
          {pending ? "발송 중…" : "메일 보내기"}
        </button>
      </fieldset>
      {result && (
        <p role={result.ok ? "status" : "alert"} className={result.ok ? "mt-4 text-sm" : "mt-4 text-sm text-red-700"}>
          {result.message}
        </p>
      )}
    </form>
  );
}
