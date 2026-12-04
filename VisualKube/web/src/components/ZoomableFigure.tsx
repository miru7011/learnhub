"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";

const MIN = 1;
const MAX = 4;
const STEP = 0.5;

interface Props {
  src: string;
  alt: string;
  caption?: string;
  variant?: "hero" | "inline";
  priority?: boolean;
  /** Known missing on the server (e.g. diagram not produced yet) → render placeholder without requesting it. */
  missing?: boolean;
}

/**
 * Figure that opens a modal viewer on click. Native <dialog> gives ESC-to-close and inert background;
 * we add an explicit Tab focus trap, zoom buttons/keys and focus return to the trigger.
 */
export function ZoomableFigure({ src, alt, caption, variant = "inline", priority = false, missing = false }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [scale, setScale] = useState(1);
  const [broken, setBroken] = useState(missing);
  const titleId = useId();

  const open = () => {
    setScale(1);
    dialogRef.current?.showModal();
  };
  const close = useCallback(() => dialogRef.current?.close(), []);
  const zoom = useCallback((delta: number) => setScale((s) => Math.min(MAX, Math.max(MIN, +(s + delta).toFixed(2)))), []);

  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    const onClose = () => triggerRef.current?.focus();
    d.addEventListener("close", onClose);
    return () => d.removeEventListener("close", onClose);
  }, []);

  const onKeyDown = (e: React.KeyboardEvent<HTMLDialogElement>) => {
    if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      zoom(STEP);
    } else if (e.key === "-") {
      e.preventDefault();
      zoom(-STEP);
    } else if (e.key === "0") {
      e.preventDefault();
      setScale(1);
    } else if (e.key === "Tab") {
      const focusables = dialogRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]), [tabindex='0']");
      if (!focusables?.length) return;
      const first = focusables[0]!;
      const last = focusables[focusables.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  if (broken) {
    return (
      <figure className={`figure figure--${variant}`}>
        <div className="figure__placeholder" role="img" aria-label={alt}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="3" y="4" width="18" height="16" rx="2" />
            <path d="M3 16l5-5 4 4 3-3 6 6" />
          </svg>
          <span>{missing ? "그림을 준비하고 있습니다. 아래 설명으로 먼저 구조를 확인하세요." : "그림을 불러오지 못했습니다. 새로고침해 보세요."}</span>
          <span className="figure__placeholder-alt">{alt}</span>
        </div>
        {caption ? <figcaption>{caption}</figcaption> : null}
      </figure>
    );
  }

  return (
    <figure className={`figure figure--${variant}`}>
      <button ref={triggerRef} type="button" className="figure__trigger" onClick={open} aria-label={`그림 확대: ${alt}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG diagrams are served statically; next/image adds nothing here */}
        <img
          src={src}
          alt={alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          onError={() => setBroken(true)}
          ref={(img) => {
            // the error may fire before hydration attaches onError
            if (img && img.complete && img.naturalWidth === 0 && img.currentSrc) setBroken(true);
          }}
        />
        <span className="figure__hint" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="M11 8v6M8 11h6M20 20l-4-4" />
          </svg>
          확대
        </span>
      </button>
      {caption ? <figcaption>{caption}</figcaption> : null}

      <dialog ref={dialogRef} className="zoom-dialog" aria-labelledby={titleId} onKeyDown={onKeyDown} onClick={(e) => e.target === dialogRef.current && close()}>
        <div className="zoom-dialog__bar">
          <p id={titleId} className="zoom-dialog__title">
            {caption ?? alt}
          </p>
          <div className="zoom-dialog__tools" role="group" aria-label="확대 도구">
            <button type="button" onClick={() => zoom(-STEP)} disabled={scale <= MIN} aria-label="축소">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14" /></svg>
            </button>
            <output className="zoom-dialog__scale" aria-live="polite">{Math.round(scale * 100)}%</output>
            <button type="button" onClick={() => zoom(STEP)} disabled={scale >= MAX} aria-label="확대">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 5v14M5 12h14" /></svg>
            </button>
            <button type="button" onClick={() => setScale(1)} disabled={scale === 1} aria-label="원래 크기">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h6M4 4v6M20 20h-6M20 20v-6M20 4h-6M20 4v6M4 20h6M4 20v-6" /></svg>
            </button>
            <button type="button" onClick={close} aria-label="닫기 (Esc)" className="zoom-dialog__close">
              <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        </div>
        <div className="zoom-dialog__stage" tabIndex={0} aria-label="확대된 그림. 스크롤해서 이동할 수 있습니다">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} alt={alt} style={{ width: `${scale * 100}%` }} />
        </div>
      </dialog>
    </figure>
  );
}
