import clsx from "clsx";
import { ChevronRight, Sparkles } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Card, ErrorNote } from "../../components/ui";
import { Sparkline } from "./charts";
import { RANGES, type CardData, type LeaderRow, type Opportunity, type PlanItem, type PlanStatus, type Platform, type PlatformStat, type Ranges } from "./data";

export const UNAVAILABLE = "Data unavailable";

export function Panel({ title, badge, action, loading, error, empty, emptyText = UNAVAILABLE, children, className }: {
  title: string; emptyText?: string; badge?: ReactNode; action?: ReactNode; loading?: boolean; error?: unknown; empty: boolean; children: ReactNode; className?: string;
}) {
  return (
    <Card className={clsx("p-5 sm:p-6", className)}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex flex-wrap items-center gap-2 font-display text-lg font-bold tracking-[-0.02em]">{title}{badge}</h2>
        {action}
      </div>
      {loading ? <div aria-busy="true" aria-label="Loading" className="h-40 animate-pulse rounded-2xl bg-surface-soft motion-reduce:animate-none" />
        : error ? <ErrorNote error={error} />
        : empty ? <p className="grid min-h-32 place-items-center rounded-2xl bg-surface-soft px-4 text-center text-sm text-ink-2">{emptyText}</p>
        : children}
    </Card>
  );
}

export function RangeTabs({ value, onChange }: { value: Ranges; onChange: (r: Ranges) => void }) {
  const active = useRef<HTMLButtonElement>(null);
  useEffect(() => { active.current?.scrollIntoView?.({ inline: "center", block: "nearest" }); }, [value]);
  return (
    <div role="group" aria-label="Date range" className="-mx-1 flex max-w-full snap-x gap-1 overflow-x-auto rounded-2xl bg-surface p-1 shadow-card sm:mx-0 sm:w-fit">
      {RANGES.map(([k, l]) => (
        <button key={k} ref={k === value ? active : undefined} aria-pressed={k === value} onClick={() => onChange(k)}
          className={clsx("min-h-11 shrink-0 snap-center whitespace-nowrap rounded-xl px-4 text-sm font-semibold sm:min-h-10", k === value ? "bg-accent-soft text-accent-ink" : "text-ink-2 hover:bg-surface-soft")}>{l}</button>
      ))}
    </div>
  );
}

const PLATFORMS: Record<Platform, { name: string; tint: string; wave: string }> = {
  instagram: { name: "Instagram", tint: "bg-ig-tint", wave: "text-ig-wave" },
  facebook: { name: "Facebook", tint: "bg-fb-tint", wave: "text-fb-wave" },
  linkedin: { name: "LinkedIn", tint: "bg-li-tint", wave: "text-li-wave" },
  youtube: { name: "YouTube", tint: "bg-yt-tint", wave: "text-yt-wave" },
};

export function PlatformStatCards({ data, loading, error }: CardData<PlatformStat[]>) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4 xl:grid-cols-2">
      {(Object.keys(PLATFORMS) as Platform[]).map((p) => {
        const { name, tint, wave } = PLATFORMS[p];
        const s = data?.find((d) => d.platform === p);
        const ok = !loading && !error && s && s.posts !== null;
        return (
          <section key={p} aria-label={name} className={clsx("min-w-0 rounded-[20px] p-4", tint)}>
            <h3 className="truncate text-[13px] font-semibold text-ink-label">{name}</h3>
            {loading ? <div aria-busy="true" aria-label="Loading" className="mt-2 h-14 animate-pulse rounded-xl bg-surface/60 motion-reduce:animate-none" />
              : error ? <p role="alert" className="mt-2 text-xs text-danger">Couldn't load</p>
              : ok ? (<>
                <p className="mt-1 font-display text-2xl font-extrabold tabular-nums tracking-[-0.03em]">{s.posts!.toLocaleString()}</p>
                <p className="text-xs text-ink-2">posts tracked</p>
                {s.delta !== null && <Delta value={s.delta} />}
                <Sparkline values={s.series} className={clsx("mt-2", wave)} />
              </>) : <p className="mt-2 text-sm text-ink-2">{UNAVAILABLE}</p>}
          </section>
        );
      })}
    </div>
  );
}

export function Delta({ value }: { value: number }) {
  const up = value >= 0;
  return <p className={clsx("mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold", up ? "bg-success-bg text-success" : "bg-surface text-danger")}>
    <span aria-hidden>{up ? "▲" : "▼"}</span><span className="sr-only">{up ? "up" : "down"}</span>{Math.abs(value).toFixed(1)}%
  </p>;
}

const pct = (v: number | null) => (v === null ? UNAVAILABLE : `${v.toFixed(1)}%`);

export function CompetitorLeaderboard({ data, loading, error }: CardData<LeaderRow[]>) {
  return (
    <Panel title="Competitor leaderboard" loading={loading} error={error} empty={!data?.length}>
      <div className="-mx-5 overflow-x-auto px-5 sm:-mx-6 sm:px-6">
        <table className="w-full min-w-[26rem] border-separate border-spacing-0 text-sm">
          <caption className="sr-only">Competitors ranked by tracked posts</caption>
          <thead>
            <tr className="text-left text-xs text-ink-2">
              <th scope="col" className="sticky left-0 bg-surface py-2 pr-3 font-medium">Competitor</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Posts</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Share</th>
              <th scope="col" className="py-2 pl-3 text-right font-medium">Change</th>
            </tr>
          </thead>
          <tbody>
            {data?.map((r) => (
              <tr key={r.competitor}>
                <th scope="row" className="sticky left-0 max-w-40 truncate border-t border-divider bg-surface py-3 pr-3 text-left font-semibold">{r.competitor}</th>
                <td className="border-t border-divider px-3 py-3 text-right tabular-nums">{r.posts?.toLocaleString() ?? UNAVAILABLE}</td>
                <td className="border-t border-divider px-3 py-3 text-right tabular-nums">{pct(r.share)}</td>
                <td className={clsx("border-t border-divider py-3 pl-3 text-right tabular-nums", r.change !== null && (r.change >= 0 ? "text-success" : "text-danger"))}>{r.change === null ? UNAVAILABLE : `${r.change >= 0 ? "+" : ""}${r.change.toFixed(1)}%`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

const pill = "rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-medium text-accent-ink";

export function OpportunityList({ data, loading, error }: CardData<Opportunity[]>) {
  return (
    <Panel title="Outperform opportunities" badge={<span className={clsx(pill, "inline-flex items-center gap-1")}><Sparkles className="size-3" aria-hidden />AI recommendation</span>}
      loading={loading} error={error} empty={!data?.length}>
      <ul className="space-y-2">
        {data?.map((o) => (
          <li key={o.id}>
            <Link to={`/recommendations/${o.id}`} className="flex min-h-11 items-center gap-3 rounded-2xl bg-surface-soft p-3 hover:bg-accent-soft">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{o.title}</span>
                <span className="block text-[13px] text-ink-2">{o.summary}</span>
                <span className="mt-2 flex flex-wrap gap-1.5">{o.tags.map((t) => <span key={t} className={pill}>{t}</span>)}<span className={pill}>{o.sources} {o.sources === 1 ? "source" : "sources"}</span></span>
              </span>
              <ChevronRight className="size-[18px] shrink-0 text-ink-2" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const STATUS: Record<PlanStatus, { label: string; dot: string }> = {
  approved: { label: "Approved", dot: "bg-pos" },
  in_review: { label: "In Review", dot: "bg-warn" },
  draft: { label: "Draft", dot: "bg-nav-icon" },
  in_production: { label: "In Production", dot: "bg-warn" },
  done: { label: "Done", dot: "bg-success" },
  planned: { label: "Planned", dot: "bg-accent" },
};

export function WeekPlan({ data, loading, error }: CardData<PlanItem[]>) {
  return (
    <Panel title="This week's plan" emptyText="Nothing planned this week." loading={loading} error={error} empty={!data?.length}
      action={<Link to="/calendar" className="inline-flex min-h-11 items-center text-sm font-semibold text-accent-ink hover:text-accent-deep">Content Calendar</Link>}>
      <ul className="space-y-2">
        {data?.map((p) => (
          <li key={p.id} className="flex items-center gap-3 rounded-2xl bg-surface-soft p-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-xs font-bold text-accent-ink">{p.day}</span>
            <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{p.topic}</span><span className="text-[13px] text-ink-2">{p.format} · {p.platform}</span></span>
            <span className="flex items-center gap-1.5 text-xs text-ink-label"><span aria-hidden className={clsx("size-2 rounded-full", STATUS[p.status].dot)} />{STATUS[p.status].label}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
