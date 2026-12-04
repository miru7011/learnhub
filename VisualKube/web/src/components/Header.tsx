"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { LessonSummary } from "@/lib/content/schema";
import { LessonSearch } from "./LessonSearch";
import { useMediaQuery } from "@/lib/client-store";
import { ThemeToggle } from "./ThemeToggle";
import { GoogleSignIn } from "./GoogleSignIn";
import { useAuth } from "./providers/AuthProvider";
import { Logo } from "./ui";

const NAV = [
  { href: "/learn", label: "학습" },
  { href: "/guides", label: "가이드" },
  { href: "/qna", label: "Q&A" },
  { href: "/documents", label: "자료실" },
];

function AccountArea() {
  const { user, loading, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const narrow = useMediaQuery("(max-width: 640px)");
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  if (loading) return <span className="avatar" aria-hidden="true" style={{ opacity: 0.4 }} />;
  if (!user) return <GoogleSignIn compact={narrow} />;
  return (
    <div ref={boxRef} style={{ position: "relative" }}>
      <button type="button" className="icon-btn" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)} aria-label={`${user.name} 계정 메뉴`} data-testid="account-menu">
        {user.picture ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="avatar" src={user.picture} alt="" referrerPolicy="no-referrer" />
        ) : (
          <span className="avatar" aria-hidden="true">
            {user.name.slice(0, 1)}
          </span>
        )}
      </button>
      {open ? (
        <div className="menu" role="menu">
          <p style={{ margin: 0, padding: "8px 10px", fontSize: "0.85rem", color: "var(--ink-3)" }}>
            <strong style={{ display: "block", color: "var(--ink)" }}>{user.name}</strong>
            {user.email}
          </p>
          <Link role="menuitem" href="/me" onClick={() => setOpen(false)}>
            내 학습 현황
          </Link>
          <button
            role="menuitem"
            type="button"
            onClick={async () => {
              setOpen(false);
              await logout();
            }}
          >
            로그아웃
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function Header({ lessons }: { lessons: LessonSummary[] }) {
  const pathname = usePathname();
  // Panels remember the path they were opened on, so navigating closes them without an effect.
  const [panel, setPanel] = useState<{ kind: "menu" | "search"; path: string } | null>(null);
  const menuOpen = panel?.kind === "menu" && panel.path === pathname;
  const searchOpen = panel?.kind === "search" && panel.path === pathname;
  const setMenuOpen = (v: boolean | ((o: boolean) => boolean)) => {
    const next = typeof v === "function" ? v(menuOpen) : v;
    setPanel(next ? { kind: "menu", path: pathname } : null);
  };
  const setSearchOpen = (v: boolean | ((o: boolean) => boolean)) => {
    const next = typeof v === "function" ? v(searchOpen) : v;
    setPanel(next ? { kind: "search", path: pathname } : null);
  };

  useEffect(() => {
    if (!menuOpen && !searchOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPanel(null);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen, searchOpen]);

  const current = (href: string) => (pathname === href || pathname.startsWith(`${href}/`) ? "page" : undefined);

  return (
    <header className="site-header">
      <div className="container-wide site-header__inner">
        {process.env.NEXT_PUBLIC_BASE_PATH ? (
          <a href="/" style={{ color: "var(--ink-3)", fontSize: "0.9rem", textDecoration: "none", minHeight: 44, display: "inline-flex", alignItems: "center" }}>
            전체 강의
          </a>
        ) : null}
        <Link href="/" className="brand" aria-label="VisualKube 홈">
          <Logo />
          <span>VisualKube</span>
          <small>그림으로 배우는 쿠버네티스</small>
        </Link>
        <nav className="main-nav" aria-label="주 메뉴">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={current(n.href)}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="header-tools">
          <LessonSearch lessons={lessons} className="search--desktop" />
          <button
            type="button"
            className="icon-btn search-open-btn"
            aria-label="강의 검색 열기"
            aria-expanded={searchOpen}
            onClick={() => setSearchOpen((o) => !o)}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-4-4" />
            </svg>
          </button>
          <ThemeToggle />
          <AccountArea />
          <button
            type="button"
            className="icon-btn header-menu-btn"
            aria-label={menuOpen ? "메뉴 닫기" : "메뉴 열기"}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav"
            onClick={() => setMenuOpen((o) => !o)}
          >
            <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2">
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
      {menuOpen ? (
        <nav id="mobile-nav" className="mobile-nav" aria-label="모바일 메뉴">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={current(n.href)}>
              {n.label}
            </Link>
          ))}
          <Link href="/me" aria-current={current("/me")}>
            내 학습 현황
          </Link>
        </nav>
      ) : null}
      {searchOpen ? (
        <div className="search-sheet">
          <LessonSearch lessons={lessons} autoFocus onNavigate={() => setSearchOpen(false)} />
        </div>
      ) : null}
    </header>
  );
}
