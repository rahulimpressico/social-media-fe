import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowLeft, ChevronLeft, ChevronRight, Download, FileSpreadsheet, Plus, Trash2, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Button, Card, ErrorNote, Field, Input, PageHeader, Select, Spinner } from "../../components/ui";
import { api, download } from "../../services/api";
import { useBrands } from "../brands/hooks";
import { atLeast, useCurrentWorkspace } from "../workspace/hooks";
import { range } from "./CalendarsHome";
import { EntryEditor } from "./EntryEditor";
import { ImportWizard } from "./ImportWizard";
import { LABEL, PLATFORMS, STATUSES, STATUS_DOT, addDays, parseYmd, useCal, useDeleteCalendar, useEntries, weekStart, ymd, type Cal, type Entry } from "./hooks";
import { DayList, MonthView, TableView, WeekView } from "./views";
import { SheetCalendar } from "../sheet/SheetCalendar";

type View = "month" | "week" | "day" | "table";
type Tab = "plan" | "workload" | "settings" | "history";
const VIEWS: View[] = ["month", "week", "day", "table"];
const TABS: [Tab, string][] = [["plan", "Plan"], ["workload", "Workload"], ["settings", "Notes & rules"], ["history", "History"]];
const seg = (on: boolean) => clsx("min-h-10 shrink-0 rounded-xl px-4 text-sm font-semibold", on ? "bg-surface text-accent-ink shadow-card" : "text-ink-2");

function Workload({ cid }: { cid: string }) {
  const { ws } = useCurrentWorkspace();
  const q = useQuery({ queryKey: ["workload", ws?.id, cid], queryFn: () => api<{ week_start: string; total: number; by_status: Record<string, number>; by_platform: Record<string, number>; open_tasks: number; done_tasks: number }[]>(`/workspaces/${ws!.id}/calendars/${cid}/workload`) });
  const entries = useEntries(cid);
  if (q.isLoading) return <Spinner />;
  const max = Math.max(1, ...(q.data ?? []).map((w) => w.total));
  const total = entries.data?.length ?? 0, done = entries.data?.filter((e) => e.status === "done").length ?? 0;
  return (
    <div className="space-y-4">
      <ErrorNote error={q.error} />
      <div><div className="mb-1 flex justify-between text-sm"><span className="font-semibold">Overall progress</span><span className="text-ink-2">{done} of {total} done</span></div>
        <div role="progressbar" aria-label="Overall progress" aria-valuenow={total ? Math.round((done / total) * 100) : 0} aria-valuemin={0} aria-valuemax={100} className="h-3 overflow-hidden rounded-full bg-surface-soft"><div className="h-full rounded-full bg-accent" style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div></div>
      {!q.data?.length ? <p className="rounded-2xl bg-surface-soft p-4 text-center text-sm text-ink-2">Add posts to see weekly workload.</p> : (
        <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0"><table className="w-full min-w-[40rem] border-separate border-spacing-0 text-sm">
          <caption className="sr-only">Posts per week</caption>
          <thead><tr className="text-left text-xs text-ink-2"><th scope="col" className="py-2 pr-3 font-medium">Week of</th><th scope="col" className="px-3 py-2 font-medium">Posts</th><th scope="col" className="px-3 py-2 font-medium">By status</th><th scope="col" className="px-3 py-2 font-medium">Platforms</th><th scope="col" className="py-2 pl-3 text-right font-medium">Tasks open / done</th></tr></thead>
          <tbody>{q.data.map((w) => (
            <tr key={w.week_start}>
              <th scope="row" className="whitespace-nowrap border-t border-divider py-3 pr-3 text-left font-semibold">{parseYmd(w.week_start).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</th>
              <td className="border-t border-divider px-3 py-3"><div className="flex items-center gap-2"><div className="h-2 w-24 overflow-hidden rounded-full bg-surface-soft"><div className="h-full rounded-full bg-accent" style={{ width: `${(w.total / max) * 100}%` }} /></div><span className="tabular-nums">{w.total}</span></div></td>
              <td className="border-t border-divider px-3 py-3"><span className="flex flex-wrap gap-2">{STATUSES.filter((s) => w.by_status[s]).map((s) => <span key={s} className="inline-flex items-center gap-1 text-xs"><span aria-hidden className={clsx("size-2 rounded-full", STATUS_DOT[s])} />{w.by_status[s]} {LABEL(s)}</span>)}</span></td>
              <td className="border-t border-divider px-3 py-3 text-ink-2">{Object.entries(w.by_platform).map(([p, n]) => `${LABEL(p)} ${n}`).join(", ")}</td>
              <td className="border-t border-divider py-3 pl-3 text-right tabular-nums">{w.open_tasks} / {w.done_tasks}</td>
            </tr>))}</tbody></table></div>
      )}
    </div>
  );
}

function History({ cid }: { cid: string }) {
  const { ws } = useCurrentWorkspace();
  const q = useQuery({ queryKey: ["history", ws?.id, cid], queryFn: () => api<{ id: string; action: string; summary: string; user: string; created_at: string }[]>(`/workspaces/${ws!.id}/calendars/${cid}/history`) });
  if (q.isLoading) return <Spinner />;
  return q.data?.length ? (
    <ul className="divide-y divide-divider">{q.data.map((h) => (
      <li key={h.id} className="flex flex-wrap items-baseline justify-between gap-x-4 py-2.5 text-sm"><span><strong className="font-semibold">{h.user}</strong> <span className="text-ink-2">{LABEL(h.action)}</span>{h.summary && <> · {h.summary}</>}</span><time className="text-xs text-ink-2" dateTime={h.created_at}>{new Date(h.created_at).toLocaleString()}</time></li>))}</ul>
  ) : <p className="text-sm text-ink-2">No activity yet.</p>;
}

function Settings({ cal, canEdit, canManage }: { cal: Cal; canEdit: boolean; canManage: boolean }) {
  const { ws } = useCurrentWorkspace();
  const brands = useBrands();
  const qc = useQueryClient();
  const nav = useNavigate();
  const [f, setF] = useState({ name: cal.name, brand_id: cal.brand_id ?? "", description: cal.description, start_date: cal.start_date ?? "", end_date: cal.end_date ?? "", status: cal.status, notes: cal.notes, posting_rules: cal.posting_rules, requires_approval: cal.requires_approval });
  const base = `/workspaces/${ws!.id}/calendars/${cal.id}`;
  const save = useMutation({ mutationFn: () => api(base, { method: "PATCH", json: { ...f, brand_id: f.brand_id || null, start_date: f.start_date || null, end_date: f.end_date || null } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["calendars"] }) });
  const del = useMutation({ mutationFn: () => api(base, { method: "DELETE" }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["calendars"] }); nav("/calendar"); } });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const area = "w-full rounded-xl border border-border-soft bg-surface-soft p-3.5 text-base focus:border-accent focus:bg-surface focus:outline-none focus:ring-[3px] focus:ring-accent/25 sm:text-sm";
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <fieldset disabled={!canEdit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><Input required value={f.name} onChange={set("name")} /></Field>
          <Field label="Brand"><Select value={f.brand_id} onChange={set("brand_id")}><option value="">No brand</option>{brands.data?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
          <Field label="Start date"><Input type="date" value={f.start_date} onChange={set("start_date")} /></Field>
          <Field label="End date"><Input type="date" value={f.end_date} onChange={set("end_date")} /></Field>
          <Field label="Status"><Select value={f.status} onChange={set("status")}><option value="draft">Draft</option><option value="active">Active</option><option value="archived">Archived</option></Select></Field>
        </div>
        <Field label="Description"><textarea rows={2} maxLength={2000} value={f.description} onChange={set("description")} className={area} /></Field>
        <Field label="Notes and instructions for this calendar"><textarea rows={4} maxLength={8000} value={f.notes} onChange={set("notes")} className={area} /></Field>
        <Field label="Brand posting rules (e.g. tone, banned words, required disclaimers, best days)"><textarea rows={4} maxLength={4000} value={f.posting_rules} onChange={set("posting_rules")} className={area} /></Field>
        <label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-accent" checked={f.requires_approval} onChange={(e) => setF({ ...f, requires_approval: e.target.checked })} /><span><span className="font-medium">Require approval</span><span className="block text-xs text-ink-2">Only managers and above can mark posts as Approved.</span></span></label>
      </fieldset>
      <ErrorNote error={save.error ?? del.error} />
      {canEdit && <div className="flex flex-wrap justify-between gap-2"><Button type="submit" loading={save.isPending}>{save.isSuccess ? "Saved" : "Save changes"}</Button>
        {canManage && <Button type="button" variant="danger" loading={del.isPending} onClick={() => { if (confirm(`Delete "${cal.name}" and all its posts? This cannot be undone.`)) del.mutate(); }}>Delete calendar</Button>}</div>}
    </form>
  );
}

function ClassicDetail() {
  const { id } = useParams();
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const cal = useCal(id);
  const all = useEntries(id);
  const canEdit = atLeast(ws?.role, "editor"), canManage = atLeast(ws?.role, "manager");
  const today = ymd(new Date());
  const [tab, setTab] = useState<Tab>("plan");
  const [view, setView] = useState<View>("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [day, setDay] = useState(today);
  const [platform, setPlatform] = useState(""), [status, setStatus] = useState("");
  const [edit, setEdit] = useState<{ entry?: Entry; date: string } | null>(null);
  const [importing, setImporting] = useState(false);

  const entries = useMemo(() => (all.data ?? []).filter((e) => (!platform || e.platforms.includes(platform as never)) && (!status || e.status === status)), [all.data, platform, status]);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["entries"] }); qc.invalidateQueries({ queryKey: ["calendars"] }); qc.invalidateQueries({ queryKey: ["workload"] }); qc.invalidateQueries({ queryKey: ["history"] }); };
  const base = `/workspaces/${ws?.id}`;
  const move = useMutation({ mutationFn: (v: { id: string; date: string }) => api(`${base}/entries/${v.id}`, { method: "PATCH", json: { planned_date: v.date } }), onSuccess: refresh });
  const nav = useNavigate();
  const delCal = useDeleteCalendar(() => nav("/calendar"));
  const dup = useMutation({ mutationFn: (e: Entry) => api(`${base}/entries/${e.id}/duplicate`, { method: "POST" }), onSuccess: refresh });
  const dl = useMutation({ mutationFn: (k: "export" | "template") => download(`${base}/calendars/${id}/${k}`, k === "export" ? `${(cal.data?.name ?? "calendar").replace(/\W+/g, "-").toLowerCase()}.xlsx` : "content-calendar-template.xlsx") });

  const step = (n: number) => setCursor((c) => (view === "month" ? new Date(c.getFullYear(), c.getMonth() + n, 1) : addDays(c, view === "week" ? 7 * n : n)));
  const title = view === "month" ? cursor.toLocaleDateString(undefined, { month: "long", year: "numeric" })
    : view === "week" ? `${weekStart(cursor).toLocaleDateString(undefined, { day: "numeric", month: "short" })} – ${addDays(weekStart(cursor), 6).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`
    : cursor.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const vp = { entries, cursor, today, canEdit, onOpen: (e: Entry) => setEdit({ entry: e, date: e.planned_date }), onAdd: (d: string) => setEdit({ date: d }), onMove: (eid: string, d: string) => { const e = all.data?.find((x) => x.id === eid); if (e && e.planned_date !== d) move.mutate({ id: eid, date: d }); }, onSelectDay: setDay };
  const dayKey = view === "day" ? ymd(cursor) : day;

  if (cal.isLoading) return <div className="grid place-items-center py-16"><Spinner /></div>;
  if (!cal.data) return <><Link to="/calendar" className="text-accent-ink underline">Back to calendars</Link><ErrorNote error={cal.error ?? new Error("Calendar not found")} /></>;
  const c = cal.data;

  return (
    <>
      <Link to="/calendar" className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-accent-ink"><ArrowLeft className="size-4" aria-hidden />All calendars</Link>
      <PageHeader title={c.name} description={[c.brand_name, range(c), LABEL(c.status), c.requires_approval ? "Approval required" : ""].filter(Boolean).join(" · ")}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" loading={dl.isPending && dl.variables === "template"} onClick={() => dl.mutate("template")}><FileSpreadsheet className="size-4" aria-hidden />Template</Button>
            <Button variant="secondary" loading={dl.isPending && dl.variables === "export"} onClick={() => dl.mutate("export")}><Download className="size-4" aria-hidden />Export</Button>
            {canEdit && <><Button variant="secondary" onClick={() => setImporting(true)}><Upload className="size-4" aria-hidden />Import Excel</Button>
              <Button onClick={() => setEdit({ date: view === "month" ? day : ymd(cursor) })}><Plus className="size-4" aria-hidden />Add post</Button></>}
            {canManage && <Button variant="danger" loading={delCal.isPending} onClick={() => delCal.ask(c.id, c.name)}><Trash2 className="size-4" aria-hidden />Delete</Button>}
          </div>} />
      <ErrorNote error={all.error ?? move.error ?? dup.error ?? dl.error} />
      <div role="tablist" aria-label="Calendar sections" className="-mx-1 mb-4 flex gap-1 overflow-x-auto px-1">
        {TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={clsx("min-h-11 shrink-0 rounded-2xl px-4 text-sm font-semibold", tab === k ? "bg-accent-soft text-accent-ink" : "text-ink-2 hover:bg-surface")}>{l}</button>)}
      </div>

      <Card className="p-4 sm:p-5">
        {tab === "plan" && (<>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            {view !== "table" ? (
              <div className="flex flex-wrap items-center gap-1">
                <Button variant="ghost" aria-label="Previous" onClick={() => step(-1)}><ChevronLeft className="size-[18px]" aria-hidden /></Button>
                <h2 className="min-w-40 text-center font-display text-lg font-bold" aria-live="polite">{title}</h2>
                <Button variant="ghost" aria-label="Next" onClick={() => step(1)}><ChevronRight className="size-[18px]" aria-hidden /></Button>
                <Button variant="secondary" onClick={() => { setCursor(new Date()); setDay(today); }}>Today</Button>
              </div>) : <h2 className="font-display text-lg font-bold">All posts</h2>}
            <div role="group" aria-label="View" className="flex gap-1 overflow-x-auto rounded-2xl bg-surface-soft p-1">{VIEWS.map((v) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={seg(view === v)}>{LABEL(v)}</button>)}</div>
          </div>
          <div className="mb-4 flex flex-wrap gap-2">
            <Select aria-label="Filter by platform" className="w-44" value={platform} onChange={(e) => setPlatform(e.target.value)}><option value="">All platforms</option>{PLATFORMS.map((p) => <option key={p} value={p}>{LABEL(p)}</option>)}</Select>
            <Select aria-label="Filter by status" className="w-44" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{STATUSES.map((s) => <option key={s} value={s}>{LABEL(s)}</option>)}</Select>
            {(platform || status) && <Button variant="ghost" onClick={() => { setPlatform(""); setStatus(""); }}>Clear filters</Button>}
          </div>
          {all.isLoading ? <div className="grid place-items-center py-10"><Spinner /></div> : (<>
            {view === "month" && <><MonthView {...vp} selected={day} />
              <div className="mt-5 border-t border-divider pt-4"><div className="mb-2 flex items-center justify-between"><h3 className="font-display font-bold">{parseYmd(day).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</h3>
                {canEdit && <Button variant="secondary" onClick={() => setEdit({ date: day })}><Plus className="size-4" aria-hidden />Add</Button>}</div>
                <DayList items={entries.filter((e) => e.planned_date === day)} onOpen={vp.onOpen} onAdd={vp.onAdd} date={day} canEdit={canEdit} /></div></>}
            {view === "week" && <WeekView {...vp} />}
            {view === "day" && <DayList items={entries.filter((e) => e.planned_date === dayKey)} onOpen={vp.onOpen} onAdd={vp.onAdd} date={dayKey} canEdit={canEdit} />}
            {view === "table" && (entries.length ? <TableView entries={entries} canEdit={canEdit} onOpen={vp.onOpen} onDuplicate={(e) => dup.mutate(e)} /> : <p className="rounded-2xl bg-surface-soft p-6 text-center text-sm text-ink-2">{all.data?.length ? "No posts match these filters." : "No posts yet. Use Add post to create the first one."}</p>)}
          </>)}
        </>)}
        {tab === "workload" && <Workload cid={c.id} />}
        {tab === "settings" && <Settings key={c.updated_at} cal={c} canEdit={canEdit} canManage={canManage} />}
        {tab === "history" && <History cid={c.id} />}
      </Card>
      {edit && <EntryEditor calendarId={c.id} entry={edit.entry} date={edit.date} canEdit={canEdit} onClose={() => setEdit(null)} />}
      {importing && <ImportWizard calendarId={c.id} onClose={() => setImporting(false)} />}
    </>
  );
}

/** Spreadsheet calendars get the flexible editor; classic calendars keep their original screen. */
export function CalendarDetail() {
  const id = useParams().id;
  const cal = useCal(id);
  if (cal.isLoading) return <div className="grid place-items-center py-16"><Spinner /></div>;
  return cal.data?.layout === "sheet" ? <SheetCalendar calId={id!} /> : <ClassicDetail />;
}
