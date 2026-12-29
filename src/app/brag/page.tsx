import type { Metadata } from "next";
import { BragForm } from "@/components/BragForm";

export const metadata: Metadata = {
  title: "성과 자랑 접수",
  description: "매출, 가입자, 접속자처럼 좋아진 소식을 보내주세요. 운영자가 승인하면 더홍보 홈 상단에 소개해드려요.",
  alternates: { canonical: "/brag" },
};

export default function BragPage() {
  return (
    <div className="wrap max-w-[560px] py-8">
      <h1 className="text-[26px] font-black tracking-[-0.04em]">📮 성과 자랑 접수함</h1>
      <p className="mt-2 text-[14.5px] leading-relaxed text-ink-2">
        이번에 얼마를 벌었다, 가입자가 늘었다, 매출·접속자·통계가 올랐다. 크든 작든 자랑하고 싶은 소식을 라디오 사연처럼 보내주세요.
        운영자가 승인하면 홈 상단에 잠깐씩 소개돼요.
      </p>
      <p className="mb-5 mt-2 text-xs text-faint">적어주신 이름·서비스·내용·링크는 홈에 그대로 공개돼요. 비밀 정보는 적지 마세요.</p>
      <div className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
        <BragForm />
      </div>
    </div>
  );
}
