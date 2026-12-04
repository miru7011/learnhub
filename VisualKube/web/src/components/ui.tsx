/** Small presentational pieces shared by server and client components. */

const HEPTA_POINTS = (() => {
  const pts: string[] = [];
  for (let i = 0; i < 7; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 7;
    pts.push(`${(50 + 46 * Math.cos(a)).toFixed(2)},${(52 + 46 * Math.sin(a)).toFixed(2)}`);
  }
  return pts.join(" ");
})();

/** Step number inside a heptagon (the Kubernetes wheel has seven spokes). */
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

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <polygon points={HEPTA_POINTS} fill="currentColor" />
      <g stroke="#fff" strokeWidth="6" strokeLinecap="round" fill="none">
        <circle cx="50" cy="52" r="15" />
        {Array.from({ length: 7 }, (_, i) => {
          const a = -Math.PI / 2 + (i * 2 * Math.PI) / 7;
          return <line key={i} x1={50 + 15 * Math.cos(a)} y1={52 + 15 * Math.sin(a)} x2={50 + 31 * Math.cos(a)} y2={52 + 31 * Math.sin(a)} />;
        })}
      </g>
    </svg>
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

export function LevelChip({ level }: { level: string }) {
  return <span className={`chip level-${level}`}>{level}</span>;
}

export function ClockIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}
