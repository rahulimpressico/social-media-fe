import clsx from "clsx";
import { useEffect, useRef, useState } from "react";
import type { EngagementPoint, FormatShare } from "./data";

/** Catmull-Rom → cubic Bézier through the points. */
export function smoothPath(pts: [number, number][]) {
  if (pts.length < 2) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [p0, p1, p2, p3] = [pts[i - 1] ?? pts[i], pts[i], pts[i + 1], pts[i + 2] ?? pts[i + 1]];
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
  }
  return d;
}

function useWidth(fallback: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width) || fallback));
    ro.observe(el);
    return () => ro.disconnect();
  }, [fallback]);
  return [ref, w] as const;
}

export function Sparkline({ values, className }: { values: number[]; className?: string }) {
  if (values.length < 2) return null;
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const pts = values.map((v, i): [number, number] => [(i / (values.length - 1)) * 100, 28 - ((v - min) / (max - min || 1)) * 24]);
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden className={clsx("h-8 w-full", className)}>
      <path d={smoothPath(pts)} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
    </svg>
  );
}

const PAD = { l: 8, r: 8, t: 16, b: 28 };

export function EngagementChart({ points }: { points: EngagementPoint[] }) {
  const [ref, w] = useWidth(600);
  const h = w < 640 ? 220 : 270;
  const peak = points.reduce((b, p, i) => (p.value > points[b].value ? i : b), 0);
  const [hover, setHover] = useState<number | null>(null);
  const active = hover ?? peak;
  const max = Math.max(...points.map((p) => p.value)) * 1.15 || 1;
  const x = (i: number) => PAD.l + (points.length < 2 ? 0 : (i / (points.length - 1)) * (w - PAD.l - PAD.r));
  const y = (v: number) => PAD.t + (1 - v / max) * (h - PAD.t - PAD.b);
  const pts = points.map((p, i): [number, number] => [x(i), y(p.value)]);
  const line = smoothPath(pts);
  const tip = `${Math.round(points[active].value).toLocaleString()} interactions / post`;
  const tipW = tip.length * 6.6 + 20;
  const tipX = Math.min(Math.max(pts[active][0] - tipW / 2, PAD.l), w - PAD.r - tipW); // stays inside the plot
  const step = w < 640 ? 2 : 1;
  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    setHover(pts.reduce((b, p, i) => (Math.abs(p[0] - px) < Math.abs(pts[b][0] - px) ? i : b), 0));
  };
  return (
    <div ref={ref} className="w-full">
      <svg width={w} height={h} role="img" onPointerMove={onMove} onPointerLeave={() => setHover(null)}
        aria-label={`Average interactions per post from ${points[0].label} to ${points.at(-1)!.label}. Peak ${Math.round(points[peak].value).toLocaleString()} in ${points[peak].label}.`}>
        <defs><linearGradient id="eng-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--color-brand-to)" stopOpacity=".2" /><stop offset="1" stopColor="var(--color-brand-from)" stopOpacity="0" /></linearGradient><linearGradient id="eng-line" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="var(--color-brand-from)" /><stop offset="1" stopColor="var(--color-brand-to)" /></linearGradient></defs>
        {points.length > 1 && <path d={`${line} L${x(points.length - 1)},${h - PAD.b} L${x(0)},${h - PAD.b} Z`} fill="url(#eng-fill)" />}
        <path d={line} fill="none" stroke="url(#eng-line)" strokeWidth="3" strokeLinecap="round" />
        <line x1={pts[active][0]} x2={pts[active][0]} y1={pts[active][1]} y2={h - PAD.b} stroke="var(--color-accent)" strokeOpacity=".3" strokeDasharray="4 4" />
        <circle cx={pts[active][0]} cy={pts[active][1]} r="6" fill="var(--color-surface)" stroke="var(--color-accent)" strokeWidth="3" />
        <g transform={`translate(${tipX},${Math.max(pts[active][1] - 40, 2)})`}>
          <rect width={tipW} height="28" rx="10" fill="var(--color-surface)" stroke="var(--color-border-soft)" />
          <text x={tipW / 2} y="18" textAnchor="middle" fontSize="12" fontWeight="600" fill="var(--color-ink)">{tip}</text>
        </g>
        {points.map((p, i) => i % step === 0 && (
          <text key={i} x={x(i)} y={h - 8} fontSize="12" fill="var(--color-ink-2)" textAnchor={i === 0 ? "start" : i === points.length - 1 ? "end" : "middle"}>{p.label}</text>
        ))}
      </svg>
    </div>
  );
}

const SEG = ["text-fmt-1", "text-fmt-2", "text-fmt-3", "text-fmt-4"];
const R = 70, C = 2 * Math.PI * R;

/** Donut + selectable legend. Selecting a row puts its share in the centre. */
export function FormatDonut({ formats }: { formats: FormatShare[] }) {
  const [sel, setSel] = useState(0);
  const total = formats.reduce((s, f) => s + f.share, 0) || 1;
  let acc = 0;
  const cur = formats[Math.min(sel, formats.length - 1)];
  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row">
      <div className="relative size-[170px] shrink-0">
        <svg viewBox="0 0 170 170" role="img" aria-label={`Content format mix: ${formats.map((f) => `${f.format} ${Math.round(f.share)}%`).join(", ")}`} className="size-full -rotate-90">
          {formats.map((f, i) => {
            const len = (f.share / total) * C;
            const el = <circle key={f.format} cx="85" cy="85" r={R} fill="none" stroke="currentColor" strokeWidth={i === sel ? 24 : 18} strokeDasharray={`${Math.max(len - 3, 0)} ${C}`} strokeDashoffset={-acc} className={clsx(SEG[i % 4], "transition-all motion-reduce:transition-none")} />;
            acc += len;
            return el;
          })}
        </svg>
        <div className="absolute inset-0 grid place-content-center text-center" aria-live="polite">
          <span className="font-display text-3xl font-extrabold tracking-[-0.03em]">{Math.round(cur.share)}%</span>
          <span className="text-xs text-ink-2">{cur.format}</span>
        </div>
      </div>
      <ul className="w-full space-y-1">
        {formats.map((f, i) => (
          <li key={f.format}>
            <button aria-pressed={i === sel} onClick={() => setSel(i)}
              className={clsx("flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm", i === sel ? "bg-accent-soft font-semibold text-accent-ink" : "hover:bg-surface-soft")}>
              <span aria-hidden className={clsx("size-3 rounded-full bg-current", SEG[i % 4])} />
              <span className="flex-1 text-left">{f.format}</span>
              <span className="tabular-nums">{Math.round(f.share)}%</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
