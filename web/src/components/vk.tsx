const HEPTA_POINTS = (() => {
  const pts: string[] = [];
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 7;
    pts.push(`${(50 + 46 * Math.cos(a)).toFixed(2)},${(52 + 46 * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
})();

export function FlowMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" fill="none">
      <rect x="2" y="8" width="10" height="10" rx="2" fill="currentColor" />
      <rect x="20" y="14" width="10" height="10" rx="2" fill="currentColor" />
      <path d="M12 13h4a4 4 0 0 1 4 4v1" stroke="currentColor" strokeWidth="2" />
    </svg>
  );
}

export function Hepta({ step, state = "todo", label }: { step: number | string; state?: "todo" | "done" | "current"; label?: string }) {
  return (
    <span className="hepta" data-state={state} aria-label={label} role={label ? "img" : undefined}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <polygon points={HEPTA_POINTS} strokeLinejoin="round" />
      </svg>
      <span aria-hidden={label ? true : undefined}>{state === "done" ? "✓" : step}</span>
    </span>
  );
}

export function ProgressBar({ percent, label }: { percent: number; label: string }) {
  const p = Math.max(0, Math.min(100, Math.round(percent)));
  return (
    <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={p} aria-label={label}>
      <span style={{ width: `${p}%` }} />
    </div>
  );
}
