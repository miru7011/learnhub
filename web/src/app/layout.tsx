import type { Metadata } from "next";
import "./globals.css";
import "./vk-skin.css";
import { AuthProvider } from "@/components/Auth";
import { SiteChrome } from "@/components/SiteChrome";

export const metadata: Metadata = {
  title: { default: "LearnHub", template: "%s · LearnHub" },
  description: "그림으로 시작하는 실습 강좌. NiFiStep과 VisualKube를 한 주소에서 엽니다.",
};

const themeBoot = `(function(){try{var t=localStorage.getItem('lh-theme');if(t==='dark'||t==='light')document.documentElement.dataset.theme=t;else if(window.matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.dataset.theme='dark';}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBoot }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css"
          crossOrigin=""
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&family=Outfit:wght@500;700&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var p=location.pathname;document.documentElement.dataset.skin=(p==='/nifistep'||p.indexOf('/nifistep/')===0)?'vk':'';}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        <a className="skip" href="#main">
          본문으로 건너뛰기
        </a>
        <AuthProvider>
          <SiteChrome />
          <main id="main">{children}</main>
        </AuthProvider>
      </body>
    </html>
  );
}
