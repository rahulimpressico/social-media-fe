import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { CalendarPlus, Table2, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button, Card, Empty, ErrorNote, Field, Input, Modal, PageHeader, Select, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { useBrands } from "../brands/hooks";
import { atLeast, useCurrentWorkspace } from "../workspace/hooks";
import { NewSheetCalendar } from "../sheet/NewSheetCalendar";
import { LABEL, parseYmd, useCalendars, useDeleteCalendar, type Cal } from "./hooks";

const fmt = (d: string | null) => (d ? parseYmd(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "");
export const range = (c: Pick<Cal, "start_date" | "end_date">) => (c.start_date || c.end_date ? `${fmt(c.start_date) || "…"} – ${fmt(c.end_date) || "…"}` : "No date range");

function NewCalendar({ onClose }: { onClose: () => void }) {
  const { ws } = useCurrentWorkspace();
  const brands = useBrands();
  const qc = useQueryClient();
  const nav = useNavigate();
  const [f, setF] = useState({ name: "", brand_id: "", start_date: "", end_date: "", description: "" });
  const create = useMutation({
    mutationFn: () => api<Cal>(`/workspaces/${ws!.id}/calendars`, { method: "POST", json: { ...f, brand_id: f.brand_id || null, start_date: f.start_date || null, end_date: f.end_date || null } }),
    onSuccess: (c) => { qc.invalidateQueries({ queryKey: ["calendars"] }); nav(`/calendar/${c.id}`); },
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal title="Create new calendar" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
        <Field label="Calendar name"><Input required maxLength={120} autoFocus value={f.name} onChange={set("name")} placeholder="e.g. January launch" /></Field>
        <Field label="Brand"><Select value={f.brand_id} onChange={set("brand_id")}><option value="">No brand</option>{brands.data?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Start date"><Input type="date" value={f.start_date} max={f.end_date || undefined} onChange={set("start_date")} /></Field>
          <Field label="End date"><Input type="date" value={f.end_date} min={f.start_date || undefined} onChange={set("end_date")} /></Field>
        </div>
        <Field label="Description"><textarea rows={3} maxLength={2000} value={f.description} onChange={set("description")} className="w-full rounded-xl border border-border-soft bg-surface-soft p-3.5 text-base focus:border-accent focus:bg-surface focus:outline-none focus:ring-[3px] focus:ring-accent/25 sm:text-sm" /></Field>
        <ErrorNote error={create.error} />
        <div className="text-right"><Button type="submit" loading={create.isPending}>Create calendar</Button></div>
      </form>
    </Modal>
  );
}

export function CalendarsHome() {
  const { ws } = useCurrentWorkspace();
  const q = useCalendars();
  const [open, setOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const canEdit = atLeast(ws?.role, "editor"), canManage = atLeast(ws?.role, "manager");
  const del = useDeleteCalendar();
  return (
    <>
      <PageHeader title="Content Calendar" description="Plan content by hand or import from Excel. Nothing here is ever published."
        actions={canEdit && <div className="flex flex-wrap gap-2"><Button variant="secondary" onClick={() => setSheetOpen(true)}><Table2 className="size-4" aria-hidden />New spreadsheet calendar</Button><Button onClick={() => setOpen(true)}><CalendarPlus className="size-4" aria-hidden />Create new calendar</Button></div>} />
      <ErrorNote error={q.error ?? del.error} />
      {q.isLoading ? <div className="grid place-items-center py-16"><Spinner /></div> : !q.data?.length ? (
        <Card><Empty icon={<CalendarPlus className="size-6" />} title="No calendars yet">{canEdit ? "Create your first calendar and add posts right here. No file needed." : "Calendars created by your team will appear here."}</Empty>
          {canEdit && <div className="pb-8 text-center"><Button onClick={() => setOpen(true)}>Create new calendar</Button></div>}</Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {q.data.map((c) => {
            const pct = c.entry_count ? Math.round((c.done_count / c.entry_count) * 100) : 0;
            return (
              <li key={c.id} className="relative"><Link to={`/calendar/${c.id}`} className="block h-full rounded-[22px] bg-surface p-5 shadow-card transition hover:-translate-y-0.5 motion-reduce:transition-none">
                <div className="flex items-start justify-between gap-2"><h2 className="font-display text-lg font-bold tracking-[-0.02em]">{c.name}</h2>
                  <span className={clsx("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium", c.status === "active" ? "bg-success-bg text-success" : "bg-surface-soft text-ink-2")}>{c.layout === "sheet" ? "Spreadsheet" : LABEL(c.status)}</span></div>
                <p className="mt-1 text-[13px] text-ink-2">{[c.brand_name, range(c)].filter(Boolean).join(" · ")}</p>
                {c.description && <p className="mt-2 line-clamp-2 text-sm text-ink-2">{c.description}</p>}
                <div className="mt-4"><div className="mb-1 flex justify-between text-xs text-ink-2"><span>{c.entry_count} {c.layout === "sheet" ? "row" : "post"}{c.entry_count === 1 ? "" : "s"}</span>{c.layout !== "sheet" && <span>{pct}% done</span>}</div>
                  <div role="progressbar" aria-label={`${c.name} progress`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-surface-soft"><div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} /></div></div>
              </Link>
              {canManage && <button type="button" aria-label={`Delete calendar ${c.name}`} title="Delete calendar" disabled={del.isPending} onClick={() => del.ask(c.id, c.name)} className="absolute bottom-3 right-3 grid size-9 place-items-center rounded-xl text-ink-2 hover:bg-danger/10 hover:text-danger"><Trash2 className="size-4" aria-hidden /></button>}</li>
            );
          })}
        </ul>
      )}
      {open && <NewCalendar onClose={() => setOpen(false)} />}
      {sheetOpen && <NewSheetCalendar onClose={() => setSheetOpen(false)} />}
    </>
  );
}
