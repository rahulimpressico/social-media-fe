import clsx from "clsx";
import { ChevronDown, Search } from "lucide-react";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";

/** One control height (40px) for every toolbar item so rows line up. */
const base = "inline-flex h-10 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40";
export const tb = clsx(base, "border border-border-soft bg-surface text-ink hover:bg-surface-soft");
export const tbGhost = clsx(base, "text-ink-2 hover:bg-accent-soft hover:text-accent-ink");
export const tbIcon = "size-10 px-0";
/** Label that collapses to an icon-only button on narrow screens (the button keeps its aria-label). */
export const Label = ({ children }: { children: ReactNode }) => <span className="hidden xl:inline">{children}</span>;

export function Pick({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <span className={clsx("relative inline-flex", className)}>
      <select {...p} className="h-10 w-full min-w-0 cursor-pointer appearance-none truncate rounded-xl border border-border-soft bg-surface pl-3 pr-9 text-sm font-semibold text-ink hover:bg-surface-soft focus:border-accent focus:outline-none focus:ring-[3px] focus:ring-accent/25">{children}</select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-ink-2" aria-hidden />
    </span>
  );
}

export function SearchBox({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <span className={clsx("relative inline-flex", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-2" aria-hidden />
      <input {...p} type="search" className="h-10 w-full min-w-0 rounded-xl border border-border-soft bg-surface-soft pl-9 pr-3 text-sm placeholder:text-ink-2/70 focus:border-accent focus:bg-surface focus:outline-none focus:ring-[3px] focus:ring-accent/25 [&::-webkit-search-cancel-button]:cursor-pointer" />
    </span>
  );
}

export const Divider = () => <span aria-hidden className="mx-0.5 hidden h-6 w-px bg-border-soft sm:block" />;
