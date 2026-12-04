import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { getLessons } from "@/lib/content/loader";
import { toSummary } from "@/lib/content/schema";
import { Header } from "@/components/Header";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { ProgressProvider } from "@/components/providers/ProgressProvider";
import { THEME_BOOT_SCRIPT } from "@/components/ThemeToggle";

export const metadata: Metadata = {
  title: { default: "VisualKube — 그림으로 배우는 쿠버네티스", template: "%s · VisualKube" },
  description: "서버 기초부터 쿠버네티스 운영까지, 아키텍처 그림과 실습으로 단계별로 배우는 학습 사이트",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f7fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1220" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  const lessons = getLessons().map(toSummary);
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
          crossOrigin="anonymous"
        />
      </head>
      <body>
        <a href="#main" className="skip-link">
          본문으로 건너뛰기
        </a>
        <AuthProvider>
          <ProgressProvider>
            <Header lessons={lessons} />
            <main id="main" tabIndex={-1}>
              {children}
            </main>
            <footer className="site-footer">
              <div className="container-wide" style={{ display: "flex", flexWrap: "wrap", gap: "8px 20px", justifyContent: "space-between" }}>
                <span>VisualKube — 그림으로 배우는 쿠버네티스</span>
                <span style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
                  <Link href="/learn">학습 로드맵</Link>
                  <Link href="/guides">가이드</Link>
                  <Link href="/qna">Q&amp;A</Link>
                  <Link href="/documents">자료실</Link>
                </span>
              </div>
            </footer>
          </ProgressProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
