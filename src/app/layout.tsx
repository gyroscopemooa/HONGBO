import { CommunityOverview } from "@/components/CommunityOverview";
import { LandingBeacon } from "@/components/LandingBeacon";
import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import { GoogleAnalytics } from "@next/third-parties/google";
import "pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css";
import "./globals.css";
import { CategoryNav } from "@/components/CategoryNav";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";
import { Logo } from "@/components/Logo";
import { SITE } from "@/lib/constants";
import { siteUrl } from "@/lib/utils";

// 홍보글·배너·공지·로그인 상태가 모든 화면에 실시간으로 반영되어야 하므로 전체를 요청 시점에 렌더링합니다.
export const dynamic = "force-dynamic";

const title = SITE.seoTitle;

// 서치콘솔 / 네이버 서치어드바이저 소유확인 값
const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
const naverVerification = "2ecfde29bd30f414f8f2ac323f0c57c198862909";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: { default: title, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.name,
  keywords: SITE.keywords,
  alternates: {
    canonical: "/",
    types: { "application/rss+xml": [{ url: "/rss.xml", title: `${SITE.name} 최신 홍보글` }] },
  },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
  verification: {
    google: googleVerification || undefined,
    other: { "naver-site-verification": naverVerification },
  },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: SITE.name,
    title,
    description: SITE.description,
    url: "/",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: title }],
  },
  twitter: { card: "summary_large_image", title, description: SITE.description, images: ["/og.png"] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:shadow-pop"
        >
          본문 바로가기
        </a>
        {/* 로그인 확인(서버 왕복)을 기다리지 않고 본문이 먼저 보이도록, 헤더는 자리만 잡아두고 나중에 채웁니다. */}
        <Suspense
          fallback={
            <header className="border-b border-line bg-white">
              <div className="wrap flex h-[60px] items-center sm:h-[68px]">
                <Logo size="md" />
              </div>
            </header>
          }
        >
          <Header />
        </Suspense>
        <CategoryNav />
        <main id="main">{children}</main>
        <details className="community-dock group fixed right-0 top-1/3 z-40">
          <summary className="cursor-pointer list-none rounded-l-xl border border-r-0 border-indigo-100 bg-white px-2 py-3 text-xs font-bold text-indigo-600 shadow-card [writing-mode:vertical-rl]">커뮤니티 <span className="group-open:hidden">열기</span><span className="hidden group-open:inline">닫기</span></summary>
          <div className="absolute right-10 top-0 max-h-[60vh] w-[320px] max-w-[calc(100vw-64px)] overflow-auto rounded-xl bg-white shadow-pop">
            <Suspense fallback={<p className="p-4 text-sm">커뮤니티 불러오는 중…</p>}><CommunityOverview /></Suspense>
          </div>
        </details>
        <LandingBeacon />
        <Footer />
      </body>
      <GoogleAnalytics gaId="G-GL2TZEQ2VH" />
    </html>
  );
}
