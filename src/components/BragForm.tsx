"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { submitBragAction } from "@/app/actions/brag";

const EMPTY = { name: "", subject: "", message: "", link: "" };

export function BragForm() {
  const [v, setV] = useState(EMPTY);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) => setV((p) => ({ ...p, [key]: e.target.value }));

  if (msg?.ok) {
    return (
      <div className="space-y-3">
        <p role="status" className="rounded-xl bg-soft p-4 text-[14.5px] text-ink-2">{msg.text}</p>
        <div className="flex gap-2">
          <button type="button" className="btn btn-outline flex-1" onClick={() => setMsg(null)}>하나 더 자랑하기</button>
          <Link href="/" className="btn btn-primary flex-1">홈으로</Link>
        </div>
      </div>
    );
  }

  const field = (key: keyof typeof EMPTY, label: string, placeholder: string, max: number, required = true) => (
    <div>
      <label htmlFor={`brag-${key}`} className="mb-1.5 block text-sm font-semibold text-ink-2">
        {label} {!required && <span className="font-normal text-faint">(선택)</span>}
      </label>
      <input id={`brag-${key}`} className="field" value={v[key]} onChange={set(key)} placeholder={placeholder} maxLength={max} required={required} />
    </div>
  );

  return (
    <form
      className="space-y-3.5"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const r = await submitBragAction(v);
          setMsg({ ok: r.ok, text: r.message });
          if (r.ok) setV(EMPTY);
        });
      }}
    >
      {field("name", "이름 또는 닉네임", "예: 홍길동", 20)}
      {field("subject", "서비스·가게 이름", "예: 길동이네 빵집", 30)}
      {field("message", "자랑 한마디", "예: 이번 달 가입자가 2배 늘었어요!", 60)}
      {field("link", "링크", "https://", 300, false)}

      <div className="rounded-xl border border-dashed border-line bg-soft p-3 text-[13.5px] text-ink-2">
        <span className="mb-1 block text-xs font-bold text-muted">홈 상단에는 이렇게 보여요</span>
        🎉 <b>{v.name || "홍길동"} 님</b> · {v.subject || "길동이네 빵집"} — {v.message || "이번 달 가입자가 2배 늘었어요!"}
      </div>

      {msg && !msg.ok && <p role="alert" className="text-sm font-medium text-brand-dark">{msg.text}</p>}
      <button type="submit" className="btn btn-primary w-full" disabled={pending}>
        {pending ? "접수하는 중…" : "자랑 접수하기"}
      </button>
    </form>
  );
}
