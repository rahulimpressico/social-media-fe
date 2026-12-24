import clsx from "clsx";
import { useMutation } from "@tanstack/react-query";
import { ChevronDown, Download, Loader2, Search } from "lucide-react";
import { download } from "../../services/api";
import { forwardRef, useEffect, useId, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; loading?: boolean };
export function Button({ variant = "primary", loading, className, children, disabled, ...p }: BtnProps) {
  return (
    <button
      {...p}
      disabled={disabled || loading}
      className={clsx(
        "inline-flex h-control items-center justify-center gap-2 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-accent text-white shadow-cta hover:bg-accent-ink",
        variant === "secondary" && "border border-border-soft bg-surface text-ink hover:bg-surface-soft",
        variant === "ghost" && "text-ink-2 hover:bg-accent-soft",
        variant === "danger" && "border border-red-200 bg-white text-red-600 hover:bg-red-50",
        className,
      )}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

const box = "h-control w-full rounded-xl border border-border-soft bg-surface-soft text-base placeholder:text-ink-2/70 focus:border-accent focus:bg-surface focus:outline-none focus:ring-[3px] focus:ring-accent/25 sm:text-sm";
const field = clsx(box, "px-3.5");

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-[13px] font-medium text-ink-label">{label}</span>
      {children}
      {hint && !error && <span className="block text-xs text-ink-2">{hint}</span>}
      {error && <span role="alert" className="block text-xs text-red-600">{error}</span>}
    </label>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) => (
  <input ref={ref} {...p} className={clsx(field, className)} />
));
/** Native select with one shared chevron. `className` sizes the wrapper (width / flex), `compact` is the dense in-card variant. */
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & { compact?: boolean }>(({ className, compact, ...p }, ref) => (
  <span className={clsx("relative block", className)}>
    <select ref={ref} {...p} className={clsx(box, "cursor-pointer appearance-none truncate pl-3.5 pr-9", compact && "h-9!")} />
    <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-2" aria-hidden />
  </span>
));

/** Search field: the icon lives inside the label, so it always sits in the field and the whole field takes the focus ring. */
export function SearchField({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={clsx("flex h-control min-w-0 items-center gap-2.5 rounded-xl border border-border-soft bg-surface-soft px-3.5 focus-within:border-accent focus-within:bg-surface focus-within:ring-[3px] focus-within:ring-accent/25", className)}>
      <Search className="size-4 shrink-0 text-ink-2" aria-hidden />
      <input type="search" {...p} className="h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-2/70 focus-visible:outline-none sm:text-sm [&::-webkit-search-cancel-button]:cursor-pointer" />
    </label>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={clsx("rounded-[22px] bg-surface shadow-card", className)}>{children}</section>;
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0 flex-1 basis-72">
        <h1 className="font-display text-[1.75rem] font-extrabold leading-tight tracking-[-0.035em] sm:text-[2rem]">{title}</h1>
        {description && <p className="mt-2 max-w-[35rem] text-[0.9375rem] leading-relaxed text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

export function Empty({ icon, title, children, actions, chips }: { icon: ReactNode; title: string; children?: ReactNode; actions?: ReactNode; chips?: string[] }) {
  return (
    <div className="flex flex-col items-center gap-5 px-6 py-14 text-center sm:gap-6">
      <div className="grid size-16 place-items-center rounded-full bg-accent-soft text-accent-ink">{icon}</div>
      <div className="space-y-2"><p className="font-display text-xl font-semibold tracking-tight">{title}</p>{children && <p className="mx-auto max-w-[27.5rem] text-[0.9375rem] leading-relaxed text-ink-2">{children}</p>}</div>
      {actions && <div className="flex flex-wrap items-center justify-center gap-2.5">{actions}</div>}
      {chips && <ul aria-label="Works with" className="flex flex-wrap justify-center gap-2">{chips.map((c) => <li key={c} className="rounded-full bg-surface-soft px-3 py-1 text-xs font-medium text-ink-2">{c}</li>)}</ul>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 aria-label="Loading" className={clsx("size-[18px] animate-spin text-ink-2", className)} />;
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  return <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{(error as Error).message}</p>;
}

import { useEffect as _useEffect, useRef as _useRef, useState as _useState } from "react";

/** Minimal accessible-enough popover menu: closes on outside click / Escape. */
export function Popover({ trigger, children, align = "left" }: { trigger: (p: { open: boolean; toggle: () => void }) => ReactNode; children: (close: () => void) => ReactNode; align?: "left" | "right" }) {
  const [open, setOpen] = _useState(false);
  const ref = _useRef<HTMLDivElement>(null);
  _useEffect(() => {
    if (!open) return;
    const down = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      {open && (
        <div className={clsx("absolute z-30 mt-1.5 min-w-56 rounded-lg border border-border-soft bg-surface p-1 shadow-card", align === "right" ? "right-0" : "left-0")}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}

export const menuItem = "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm text-ink-label hover:bg-accent-soft";

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  _useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <div className="absolute inset-0 bg-accent-deep/20 backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label={title} className={clsx("relative max-h-[90vh] w-full overflow-auto rounded-xl bg-white shadow-xl", wide ? "max-w-4xl" : "max-w-md")}>
        <div className="sticky top-0 flex items-center justify-between border-b border-zinc-100 bg-white px-5 py-3"><h2 className="font-semibold">{title}</h2><button onClick={onClose} aria-label="Close" className="rounded p-1 text-zinc-500 hover:bg-zinc-100">✕</button></div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const c: Record<string, string> = { draft: "bg-zinc-100 text-zinc-700", scheduled: "bg-blue-50 text-blue-700", published: "bg-emerald-50 text-emerald-700", failed: "bg-red-50 text-red-700", connected: "bg-emerald-50 text-emerald-700", expired: "bg-amber-50 text-amber-800", error: "bg-red-50 text-red-700", disconnected: "bg-zinc-100 text-zinc-600" };
  return <span className={clsx("rounded px-1.5 py-0.5 text-xs font-medium capitalize", c[status] ?? c.draft)}>{status}</span>;
}

export const CREDIT = "Rahul Katoch";

/** SocialGraph mark: gradient squircle with a rising node graph, plus a two-tone wordmark. */
export function Logo({ className, hideWord }: { className?: string; hideWord?: boolean }) {
  const id = useId().replace(/:/g, ""); // gradient ids must be unique per instance, or a hidden copy (desktop sidebar on mobile) steals the reference
  return (
    <span className={clsx("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 40 40" className="size-10 shrink-0 drop-shadow-[0_8px_14px_color-mix(in_srgb,var(--color-brand-from)_35%,transparent)]" role="img" aria-label="SocialGraph">
        <defs>
          <linearGradient id={`${id}-bg`} x1="4" y1="2" x2="36" y2="38" gradientUnits="userSpaceOnUse"><stop style={{ stopColor: "var(--color-brand-from)" }} /><stop offset="1" style={{ stopColor: "var(--color-brand-to)" }} /></linearGradient>
          <linearGradient id={`${id}-sheen`} x1="0" y1="0" x2="0" y2="20" gradientUnits="userSpaceOnUse"><stop stopColor="#fff" stopOpacity=".28" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        </defs>
        <rect width="40" height="40" rx="12" fill={`url(#${id}-bg)`} />
        <rect width="40" height="20" rx="12" fill={`url(#${id}-sheen)`} />
        <path d="M9 28.5 17 19l6 5 8-11" fill="none" stroke="#fff" strokeOpacity=".9" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="9" cy="28.5" r="2.6" fill="#fff" /><circle cx="17" cy="19" r="2.6" fill="#fff" /><circle cx="23" cy="24" r="2.6" fill="#fff" />
        <circle cx="31" cy="13" r="3.6" fill="#fff" /><circle cx="31" cy="13" r="1.5" style={{ fill: "var(--color-accent)" }} />
      </svg>
      {!hideWord && <span className="font-display text-[22px] font-extrabold tracking-[-0.035em] text-ink">Social<span className="text-gradient">Graph</span></span>}
    </span>
  );
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select,textarea,[tabindex]:not([tabindex="-1"])';

/** One-click Excel/file download of a list from the API (authenticated; shows its own error). */
export function DownloadButton({ path, filename, label = "Download", variant = "secondary" }: { path: string; filename: string; label?: string; variant?: "secondary" | "ghost" }) {
  const m = useMutation({ mutationFn: () => download(path, filename) });
  return (
    <span className="inline-flex flex-col items-start">
      <Button type="button" variant={variant} loading={m.isPending} onClick={() => m.mutate()}><Download className="size-4" aria-hidden />{label}</Button>
      {m.isError && <span role="alert" className="mt-1 text-xs text-danger">Download failed. Try again.</span>}
    </span>
  );
}

/** Slide-in side panel: focus trapped, Esc / backdrop close, body scroll locked, focus restored on close. */
export function Drawer({ label, onClose, children }: { label: string; onClose: () => void; children: ReactNode }) {
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const el = panel.current!;
    const opener = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    el.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close.current();
      if (e.key !== "Tab") return;
      const f = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)];
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || !el.contains(document.activeElement))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (document.activeElement === last || !el.contains(document.activeElement))) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = overflow; opener?.focus(); };
  }, []);
  return (
    <div className="fixed inset-0 z-40">
      <div className="absolute inset-0 bg-accent-deep/20 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={label}
        className="absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col bg-panel-bg pl-[env(safe-area-inset-left)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-card motion-safe:animate-slide-in">
        {children}
      </div>
    </div>
  );
}

const PLATFORM_STYLE: Record<string, [string, string]> = { instagram: ["bg-pink-600", "Instagram"], facebook: ["bg-blue-600", "Facebook"], linkedin: ["bg-sky-700", "LinkedIn"], youtube: ["bg-red-600", "YouTube"], tiktok: ["bg-teal-700", "TikTok"] };
export const platformName = (p: string) => PLATFORM_STYLE[p]?.[1] ?? p;
export function PlatformBadge({ platform, className }: { platform: string; className?: string }) {
  const [bg, label] = PLATFORM_STYLE[platform] ?? ["bg-zinc-500", platform];
  return <span title={label} className={clsx("inline-grid size-5 shrink-0 place-items-center rounded text-[10px] font-bold text-white", bg, className)}>{label[0]}</span>;
}
