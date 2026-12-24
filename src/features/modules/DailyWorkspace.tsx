import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowDown, ArrowUp, BellRing, Settings2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, Card, ErrorNote, PageHeader, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { useAuth } from "../../store/auth";
import { useCurrentWorkspace } from "../workspace/hooks";
import { cap } from "./hooks";

type Row = { id: string; type: string; title: string; href: string; due_date?: string | null; priority?: string; status?: string; planned_date?: string; calendar?: string; platform?: string; category?: string; kind?: string; end_date?: string | null; version?: number };
type Daily = Record<string, Row[]> & { overdue_count: number };
type Widget = { id: keyof Daily & string; title: string; empty: string; cta: [string, string]; meta: (r: Row) => string; complete?: boolean };

const WIDGETS: Widget[] = [
  { id: "today_tasks", title: "Today's tasks", empty: "Nothing due today.", cta: ["Open tasks", "/tasks"], meta: (r) => [r.due_date, cap(r.priority ?? "")].filter(Boolean).join(" · "), complete: true },
  { id: "pending_tasks", title: "Pending tasks", empty: "No open tasks assigned to you.", cta: ["Open tasks", "/tasks"], meta: (r) => [r.due_date ? `Due ${r.due_date}` : "No date", cap(r.status ?? "")].join(" · "), complete: true },
  { id: "upcoming_posts", title: "Upcoming content posts", empty: "No posts in the next 7 days.", cta: ["Open calendar", "/calendar"], meta: (r) => `${r.planned_date} · ${r.calendar} · ${cap(r.status ?? "")}` },
  { id: "pending_approvals", title: "Needs approval", empty: "Nothing waiting for review.", cta: ["Open calendar", "/calendar"], meta: (r) => `${r.planned_date} · ${r.calendar}` },
  { id: "important_notes", title: "Important notes", empty: "Pin a note to keep it here.", cta: ["Open notes", "/notes"], meta: (r) => r.category ?? "" },
  { id: "pinned_references", title: "Pinned references", empty: "Bookmark a reference to keep it here.", cta: ["Open references", "/references"], meta: (r) => cap(r.platform ?? "") },
  { id: "new_ideas", title: "New content ideas", empty: "No new ideas waiting.", cta: ["Open ideas", "/ideas"], meta: (r) => `${cap(r.platform ?? "")} · ${cap(r.priority ?? "")} priority` },
  { id: "active_campaigns", title: "Active campaigns", empty: "No active campaigns.", cta: ["Open campaigns", "/campaigns"], meta: (r) => (r.end_date ? `Ends ${r.end_date}` : "No end date") },
  { id: "recent_research", title: "Recent research", empty: "No research saved yet.", cta: ["Open research", "/research"], meta: (r) => cap(r.kind ?? "") },
  { id: "recent_strategies", title: "Recently updated strategies", empty: "No strategies yet.", cta: ["Open strategies", "/strategies"], meta: (r) => `${cap(r.status ?? "")} · v${r.version}` },
];
const KEY = "smm-daily-layout";
type Layout = { id: string; show: boolean }[];
const defaults = (): Layout => WIDGETS.map((w) => ({ id: w.id, show: true }));
function load(): Layout {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Layout | null;
    if (!Array.isArray(saved)) return defaults();
    const known = saved.filter((s) => WIDGETS.some((w) => w.id === s.id));
    return [...known, ...defaults().filter((d) => !known.some((s) => s.id === d.id))];
  } catch { return defaults(); }
}

function WidgetCard({ w, rows, complete }: { w: Widget; rows: Row[]; complete: (id: string) => void }) {
  return (
    <Card className="min-w-0 p-5">
      <div className="mb-3 flex items-center justify-between gap-2"><h2 className="font-display text-base font-bold">{w.title}</h2><Link to={w.cta[1]} className="inline-flex min-h-11 items-center text-sm font-semibold text-accent-ink hover:text-accent-deep">{w.cta[0]}</Link></div>
      {!rows.length ? <p className="rounded-2xl bg-surface-soft p-4 text-center text-sm text-ink-2">{w.empty}</p> : (
        <ul className="space-y-1.5">{rows.map((r) => (
          <li key={r.id} className="flex items-center gap-2 rounded-2xl bg-surface-soft px-3">
            {w.complete && <input type="checkbox" className="size-5 shrink-0 accent-accent" aria-label={`Mark ${r.title} done`} onChange={() => complete(r.id)} />}
            <Link to={r.href} className="min-w-0 flex-1 py-2.5"><span className="block truncate text-sm font-semibold">{r.title}</span><span className="block truncate text-xs text-ink-2">{w.meta(r)}</span></Link>
          </li>))}</ul>
      )}
    </Card>
  );
}

export function DailyWorkspace() {
  const { ws } = useCurrentWorkspace();
  const user = useAuth((s) => s.user);
  const qc = useQueryClient();
  const [layout, setLayout] = useState<Layout>(load);
  const [custom, setCustom] = useState(false);
  const q = useQuery({ queryKey: ["daily", ws?.id], queryFn: () => api<Daily>(`/workspaces/${ws!.id}/daily`), enabled: !!ws });
  const done = useMutation({ mutationFn: (id: string) => api(`/workspaces/${ws!.id}/tasks/${id}`, { method: "PATCH", json: { status: "completed" } }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["daily"] }); qc.invalidateQueries({ queryKey: ["tasks"] }); } });
  const review = useQuery({ queryKey: ["pending-reviews", ws?.id], queryFn: () => api<{ type: string; id: string; title: string; href: string; requested_at: string }[]>(`/workspaces/${ws!.id}/reviews/pending`), enabled: !!ws });
  const save = (l: Layout) => { setLayout(l); try { localStorage.setItem(KEY, JSON.stringify(l)); } catch { /* private mode: layout just won't persist */ } };
  const move = (i: number, d: number) => { const l = [...layout]; [l[i], l[i + d]] = [l[i + d], l[i]]; save(l); };
  const hour = new Date().getHours();
  const d = q.data;

  return (
    <>
      <PageHeader title={`${hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"}, ${user?.full_name.split(" ")[0] ?? ""}`} description={new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
        actions={<Button variant="secondary" aria-expanded={custom} onClick={() => setCustom((v) => !v)}><Settings2 className="size-4" aria-hidden />Customize</Button>} />
      {custom && (
        <Card className="mb-4 p-5">
          <div className="mb-2 flex items-center justify-between"><h2 className="font-display font-bold">Show, hide and reorder sections</h2><Button variant="ghost" onClick={() => save(defaults())}>Reset</Button></div>
          <ul className="grid gap-1 sm:grid-cols-2">{layout.map((l, i) => (
            <li key={l.id} className="flex items-center gap-2 rounded-xl bg-surface-soft px-3">
              <label className="flex min-h-11 flex-1 items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-accent" checked={l.show} onChange={() => save(layout.map((x) => (x.id === l.id ? { ...x, show: !x.show } : x)))} />{WIDGETS.find((w) => w.id === l.id)!.title}</label>
              <button type="button" aria-label={`Move ${WIDGETS.find((w) => w.id === l.id)!.title} up`} disabled={i === 0} onClick={() => move(i, -1)} className="grid size-11 place-items-center text-ink-2 disabled:opacity-30"><ArrowUp className="size-4" aria-hidden /></button>
              <button type="button" aria-label={`Move ${WIDGETS.find((w) => w.id === l.id)!.title} down`} disabled={i === layout.length - 1} onClick={() => move(i, 1)} className="grid size-11 place-items-center text-ink-2 disabled:opacity-30"><ArrowDown className="size-4" aria-hidden /></button>
            </li>))}</ul>
          <p className="mt-2 text-xs text-ink-2">Saved in this browser.</p>
        </Card>
      )}
      <ErrorNote error={q.error ?? done.error} />
      {q.isLoading ? <div className="grid place-items-center py-16"><Spinner /></div> : d && (<>
        {(d.reminders?.length > 0 || d.overdue_count > 0) && (
          <div role="status" className="mb-4 flex items-start gap-3 rounded-2xl bg-surface p-4 shadow-card">
            <BellRing className="mt-0.5 size-[18px] shrink-0 text-warn" aria-hidden />
            <div className="text-sm"><p className="font-semibold">{d.overdue_count > 0 && `${d.overdue_count} overdue task${d.overdue_count === 1 ? "" : "s"}`}{d.overdue_count > 0 && d.reminders.length > 0 && " · "}{d.reminders.length > 0 && `${d.reminders.length} reminder${d.reminders.length === 1 ? "" : "s"} due`}</p>
              <ul className="mt-1">{d.reminders.map((r) => <li key={r.id}><Link to={r.href} className="font-medium text-accent-ink underline">{r.title}</Link></li>)}</ul></div>
          </div>
        )}
        <div className={clsx("grid gap-4 lg:grid-cols-2")}>
          {layout.filter((l) => l.show).map((l) => { const w = WIDGETS.find((x) => x.id === l.id)!; return <WidgetCard key={w.id} w={w} rows={w.id === "pending_approvals" ? [...d.pending_approvals, ...(review.data ?? []).map((r) => ({ ...r, planned_date: r.requested_at.slice(0, 10), calendar: "review requested" }))] : (d[w.id] as Row[])} complete={(id) => done.mutate(id)} />; })}
        </div>
        {!layout.some((l) => l.show) && <p className="rounded-2xl bg-surface-soft p-6 text-center text-sm text-ink-2">All sections are hidden. Use Customize to show some.</p>}
      </>)}
    </>
  );
}
