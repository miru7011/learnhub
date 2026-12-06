"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { GoogleSignIn, ThemeToggle } from "./Auth";
import { FlowMark } from "./vk";

const NAV = [
  { href: "/nifistep#roadmap", label: "학습", match: "learn" },
  { href: "/nifistep/guides", label: "가이드", match: "guides" },
  { href: "/nifistep/qna", label: "Q&A", match: "qna" },
  { href: "/nifistep/documents", label: "자료실", match: "documents" },
] as const;

function isNifi(pathname: string) {
  return pathname === "/nifistep" || pathname.startsWith("/nifistep/");
}

export function SiteChrome() {
  const pathname = usePathname();
  const nifi = isNifi(pathname);
  const [menuOpen, setMenuOpen] = useState(false);

  if (typeof document !== "undefined") {
    document.documentElement.dataset.skin = nifi ? "vk" : "";
  }

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  if (!nifi) {
    return (
      <header className="site-header">
        <a className="brand" href="/">
          LearnHub
          <small>그림으로 시작하는 실습</small>
        </a>
        <div className="header-actions">
          <ThemeToggle />
          <GoogleSignIn />
        </div>
      </header>
    );
  }

  const current = (item: (typeof NAV)[number]) => {
    if (item.match === "learn") return pathname === "/nifistep" || pathname.startsWith("/nifistep/learn") ? "page" : undefined;
    if (item.match === "guides") return pathname.startsWith("/nifistep/guides") ? "page" : undefined;
    if (item.match === "qna") return pathname.startsWith("/nifistep/qna") ? "page" : undefined;
    return pathname.startsWith("/nifistep/documents") ? "page" : undefined;
  };

  return (
    <header className="site-header">
      <div className="container-wide site-header__inner">
        <a className="hub-link" href="/">
          전체 강의
        </a>
        <Link href="/nifistep" className="brand" aria-label="NiFiStep 홈">
          <FlowMark />
          <span>NiFiStep</span>
          <small>그림으로 따라 하는 Apache NiFi</small>
        </Link>
        <nav className="main-nav" aria-label="주 메뉴">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} aria-current={current(item)}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="header-tools">
          <ThemeToggle />
          <GoogleSignIn />
          <button
            type="button"
            className="icon-btn header-menu-btn"
            aria-label={menuOpen ? "메뉴 닫기" : "메뉴 열기"}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen((open) => !open)}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
      {menuOpen ? (
        <nav id="mobile-nav" className="mobile-nav" aria-label="모바일 메뉴">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} aria-current={current(item)}>
              {item.label}
            </Link>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
