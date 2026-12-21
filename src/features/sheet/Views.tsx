import clsx from "clsx";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, Select } from "../../components/ui";
import { tb, tbGhost, tbIcon } from "./toolbar";
import { addDays, parseYmd, weekStart, ymd } from "../calendar/hooks";
import { blank, toText, type Col, type Row, type SheetCfg } from "./data";
import { Chip, chipStyle } from "./fields";

type P = { cols: Col[]; all: Row[]; shown: Row[]; cfg: SheetCfg; canEdit: boolean; onOpen: (id: string) => void; onAdd: (cells: Record<string, string>) => void; onSetCell: (id: string, key: string, v: string | null) => void };

/** Date of each row for the calendar views. With carry_date, a row with no date of its own sits under the last date above it (view only, the data is never changed). */
export function effectiveDates(all: Row[], cfg: SheetCfg): Map<string, string | null> {
  const m = new Map<string, string | null>();
  let last: string | null = null;
  for (const r of all) {
    const d = cfg.date_col ? toText(r.cells[cfg.date_col]) : "";
    if (/^\d{4}-\d{2}-\d{2}$/.test(d)) last = d;
    m.set(r.id, /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : cfg.carry_date ? last : null);
  }
  return m;
}
export const titleOf = (r: Row, cols: Col[], cfg: SheetCfg) => {
  const t = cfg.title_col ? toText(r.cells[cfg.title_col]) : "";
  return (t || toText(r.cells[cols.find((c) => (c.type === "text" || c.type === "long_text") && !blank(r.cells[c.key]))?.key ?? ""]) || "(untitled)").split("\n")[0];
};

function Item({ r, p }: { r: Row; p: P }) {
  const st = p.cfg.status_col ? toText(r.cells[p.cfg.status_col]) : "";
  return <button type="button" onClick={() => p.onOpen(r.id)} style={st ? chipStyle(st) : undefined} className={clsx("block w-full truncate rounded-md px-1.5 py-0.5 text-left text-xs font-medium", !st && "bg-surface-soft text-ink")} title={titleOf(r, p.cols, p.cfg)}>{titleOf(r, p.cols, p.cfg)}</button>;
}
const NoDate = ({ p }: { p: P }) => !p.cfg.date_col ? <p className="rounded-2xl bg-surface-soft p-4 text-sm text-ink-2">Choose a Date column in “View settings” to use this view.</p> : null;
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function useByDate(p: P) {
  const eff = useMemo(() => effectiveDates(p.all, p.cfg), [p.all, p.cfg]);
  return useMemo(() => { const m = new Map<string, Row[]>(); for (const r of p.shown) { const d = eff.get(r.id); if (d) (m.get(d) ?? m.set(d, []).get(d)!).push(r); } return m; }, [p.shown, eff]);
}
const Nav = ({ label, prev, next, today }: { label: string; prev: () => void; next: () => void; today: () => void }) => (
  <div className="mb-3 flex flex-wrap items-center gap-2">
    <button type="button" aria-label="Previous" onClick={prev} className={clsx(tb, tbIcon)}><ChevronLeft className="size-4" aria-hidden /></button>
    <button type="button" aria-label="Next" onClick={next} className={clsx(tb, tbIcon)}><ChevronRight className="size-4" aria-hidden /></button>
    <button type="button" onClick={today} className={tbGhost}>Today</button>
    <h2 className="ml-1 font-display text-lg font-bold">{label}</h2>
  </div>
);

export function MonthView(p: P) {
  const [cur, setCur] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const by = useByDate(p);
  const first = weekStart(cur), days = Array.from({ length: 42 }, (_, i) => addDays(first, i));
  return (
    <div><NoDate p={p} />
      <Nav label={cur.toLocaleDateString(undefined, { month: "long", year: "numeric" })} prev={() => setCur(new Date(cur.getFullYear(), cur.getMonth() - 1, 1))} next={() => setCur(new Date(cur.getFullYear(), cur.getMonth() + 1, 1))} today={() => setCur(new Date(new Date().getFullYear(), new Date().getMonth(), 1))} />
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-2xl border border-border-soft bg-border-soft">
        {DOW.map((d) => <div key={d} className="bg-surface-soft px-2 py-1.5 text-xs font-semibold text-ink-2">{d}</div>)}
        {days.map((d) => {
          const k = ymd(d), items = by.get(k) ?? [];
          return (
            <div key={k} className={clsx("group min-h-24 space-y-1 bg-surface p-1.5", d.getMonth() !== cur.getMonth() && "opacity-50")}>
              <div className="flex items-center justify-between text-xs"><span className={clsx("tabular-nums", k === ymd(new Date()) && "rounded-full bg-accent px-1.5 text-white")}>{d.getDate()}</span>
                {p.canEdit && p.cfg.date_col && <button type="button" aria-label={`Add post on ${k}`} onClick={() => p.onAdd({ [p.cfg.date_col!]: k })} className="rounded p-0.5 opacity-0 hover:bg-accent-soft focus:opacity-100 group-hover:opacity-100"><Plus className="size-3.5" aria-hidden /></button>}</div>
              {items.slice(0, 4).map((r) => <Item key={r.id} r={r} p={p} />)}
              {items.length > 4 && <p className="text-[11px] text-ink-2">+{items.length - 4} more</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function WeekView(p: P) {
  const [cur, setCur] = useState(() => weekStart(new Date()));
  const by = useByDate(p);
  const days = Array.from({ length: 7 }, (_, i) => addDays(cur, i));
  return (
    <div><NoDate p={p} />
      <Nav label={`${days[0].toLocaleDateString(undefined, { day: "numeric", month: "short" })} – ${days[6].toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })}`} prev={() => setCur(addDays(cur, -7))} next={() => setCur(addDays(cur, 7))} today={() => setCur(weekStart(new Date()))} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">{days.map((d) => { const k = ymd(d), items = by.get(k) ?? []; return (
        <div key={k} className="min-h-40 space-y-1.5 rounded-2xl bg-surface-soft p-2.5"><div className="flex items-center justify-between text-xs font-semibold"><span>{d.toLocaleDateString(undefined, { weekday: "short", day: "numeric" })}</span>
          {p.canEdit && p.cfg.date_col && <button type="button" aria-label={`Add post on ${k}`} onClick={() => p.onAdd({ [p.cfg.date_col!]: k })} className="rounded p-0.5 hover:bg-accent-soft"><Plus className="size-3.5" aria-hidden /></button>}</div>
          {items.map((r) => <Item key={r.id} r={r} p={p} />)}</div>); })}</div>
    </div>
  );
}

export function DayView(p: P) {
  const [day, setDay] = useState(ymd(new Date()));
  const by = useByDate(p);
  const items = by.get(day) ?? [];
  const show = p.cols.filter((c) => !c.hidden && c.key !== p.cfg.date_col);
  return (
    <div><NoDate p={p} />
      <Nav label={parseYmd(day).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" })} prev={() => setDay(ymd(addDays(parseYmd(day), -1)))} next={() => setDay(ymd(addDays(parseYmd(day), 1)))} today={() => setDay(ymd(new Date()))} />
      <div className="space-y-2">{items.map((r) => (
        <button key={r.id} type="button" onClick={() => p.onOpen(r.id)} className="block w-full rounded-2xl bg-surface-soft p-3 text-left hover:bg-accent-soft"><p className="font-semibold">{titleOf(r, p.cols, p.cfg)}</p>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">{show.filter((c) => !blank(r.cells[c.key]) && c.key !== p.cfg.title_col).map((c) => <span key={c.key}><span className="font-medium">{c.name}:</span> {toText(r.cells[c.key]).slice(0, 60)}</span>)}</p></button>))}
        {!items.length && <p className="rounded-2xl bg-surface-soft p-6 text-center text-sm text-ink-2">Nothing planned for this day.</p>}
        {p.canEdit && p.cfg.date_col && <Button variant="secondary" onClick={() => p.onAdd({ [p.cfg.date_col!]: day })}><Plus className="size-4" aria-hidden />Add post on this day</Button>}</div>
    </div>
  );
}

export function KanbanView(p: P) {
  const sc = p.cols.find((c) => c.key === p.cfg.status_col);
  const [over, setOver] = useState<string | null>(null);
  if (!sc) return <p className="rounded-2xl bg-surface-soft p-4 text-sm text-ink-2">Choose a Status column in “View settings” to use the board.</p>;
  const lanes = Array.from(new Set([...sc.options, ...p.shown.map((r) => toText(r.cells[sc.key])).filter(Boolean)]));
  const group = (l: string) => p.shown.filter((r) => toText(r.cells[sc.key]) === l && Object.keys(r.cells).length > 0);
  const none = p.shown.filter((r) => blank(r.cells[sc.key]) && Object.keys(r.cells).length > 0);
  const lane = (name: string, items: Row[], value: string | null) => (
    <div key={name} onDragOver={(e) => { e.preventDefault(); setOver(name); }} onDragLeave={() => setOver(null)} onDrop={(e) => { setOver(null); const id = e.dataTransfer.getData("text/plain"); if (id && p.canEdit) p.onSetCell(id, sc.key, value); }}
      className={clsx("w-64 shrink-0 space-y-2 rounded-2xl bg-surface-soft p-2.5", over === name && "ring-2 ring-accent")} aria-label={`${name} lane`}>
      <h3 className="flex items-center justify-between text-sm font-semibold">{value ? <Chip text={name} /> : name}<span className="text-xs text-ink-2">{items.length}</span></h3>
      {items.map((r) => <div key={r.id} draggable={p.canEdit} onDragStart={(e) => e.dataTransfer.setData("text/plain", r.id)}><button type="button" onClick={() => p.onOpen(r.id)} className="block w-full rounded-xl bg-surface p-2.5 text-left text-sm shadow-card hover:bg-accent-soft"><span className="line-clamp-3">{titleOf(r, p.cols, p.cfg)}</span></button></div>)}
    </div>
  );
  return <div className="flex gap-3 overflow-x-auto pb-2">{lane("No status", none, null)}{lanes.map((l) => lane(l, group(l), l))}</div>;
}

export function ViewSettings({ cols, cfg, onChange }: { cols: Col[]; cfg: SheetCfg; onChange: (c: Partial<SheetCfg>) => void }) {
  const sel = (label: string, key: "date_col" | "title_col" | "status_col", types: string[]) => (
    <label className="block space-y-1 text-xs font-medium text-ink-2">{label}<Select value={cfg[key] ?? ""} onChange={(e) => onChange({ [key]: e.target.value || null })}><option value="">None</option>{cols.filter((c) => types.includes(c.type)).map((c) => <option key={c.key} value={c.key}>{c.name}</option>)}</Select></label>
  );
  return (
    <div className="w-72 space-y-3 p-2">
      {sel("Date column", "date_col", ["date"])}{sel("Title column", "title_col", ["text", "long_text", "dropdown", "status"])}{sel("Status column", "status_col", ["status", "dropdown"])}
      <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={!!cfg.carry_date} onChange={(e) => onChange({ carry_date: e.target.checked })} className="mt-0.5" /><span>Show rows without a date under the date above them. Only affects these views; your data is not changed.</span></label>
    </div>
  );
}
