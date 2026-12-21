import clsx from "clsx";
import { Copy, ListChecks } from "lucide-react";
import { useState } from "react";
import { Button } from "../../components/ui";
import { LABEL, STATUS_DOT, addDays, entryLabel, parseYmd, weekStart, ymd, type Entry } from "./hooks";

export type ViewProps = { entries: Entry[]; cursor: Date; today: string; canEdit: boolean; onOpen: (e: Entry) => void; onAdd: (date: string) => void; onMove: (id: string, date: string) => void; onSelectDay: (d: string) => void };
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const byDate = (es: Entry[]) => { const m = new Map<string, Entry[]>(); es.forEach((e) => m.set(e.planned_date, [...(m.get(e.planned_date) ?? []), e])); return m; };
const firstTime = (e: Entry) => Object.values(e.platform_times).sort()[0] ?? "";
const progress = (e: Entry) => (e.tasks.length ? `${e.tasks.filter((t) => t.done).length}/${e.tasks.length}` : "");

/** HTML5 drag and drop: chips are draggable, day cells are drop targets. Touch users change the date in the editor. */
function useDnd(canEdit: boolean, onMove: ViewProps["onMove"]) {
  const [over, setOver] = useState<string | null>(null);
  return {
    over,
    chip: (e: Entry) => canEdit ? { draggable: true, onDragStart: (ev: React.DragEvent) => { ev.dataTransfer.setData("text/plain", e.id); ev.dataTransfer.effectAllowed = "move"; } } : {},
    cell: (date: string) => canEdit ? {
      onDragOver: (ev: React.DragEvent) => { ev.preventDefault(); setOver(date); },
      onDragLeave: () => setOver((o) => (o === date ? null : o)),
      onDrop: (ev: React.DragEvent) => { ev.preventDefault(); setOver(null); const id = ev.dataTransfer.getData("text/plain"); if (id) onMove(id, date); },
    } : {},
  };
}

function Chip({ e, onOpen, dnd, compact }: { e: Entry; onOpen: (e: Entry) => void; dnd: ReturnType<typeof useDnd>; compact?: boolean }) {
  return (
    <button {...dnd.chip(e)} onClick={(ev) => { ev.stopPropagation(); onOpen(e); }} title={`${e.post_code} · ${entryLabel(e)}`}
      className={clsx("flex w-full items-center gap-1.5 rounded-lg bg-accent-soft px-1.5 text-left text-xs font-medium text-accent-ink hover:bg-accent/20", compact ? "py-0.5" : "min-h-11 py-1 sm:min-h-0")}>
      <span aria-hidden className={clsx("size-1.5 shrink-0 rounded-full", STATUS_DOT[e.status])} />
      <span className="truncate">{entryLabel(e)}</span>
    </button>
  );
}

export function MonthView({ entries, cursor, today, canEdit, onOpen, onAdd, onMove, onSelectDay, selected }: ViewProps & { selected: string }) {
  const dnd = useDnd(canEdit, onMove);
  const map = byDate(entries);
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const count = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7;
  const cells = Array.from({ length: Math.ceil((lead + count) / 7) * 7 }, (_, i) => addDays(first, i - lead));
  return (<>
    <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-ink-2">{DOW.map((d) => <div key={d} className="py-1">{d}</div>)}</div>
    <div className="mt-1 grid grid-cols-7 gap-1">
      {cells.map((d) => {
        const key = ymd(d), items = map.get(key) ?? [], inMonth = d.getMonth() === cursor.getMonth();
        return (
          <div key={key} role="button" tabIndex={0} aria-label={`${key}, ${items.length} post${items.length === 1 ? "" : "s"}`} aria-pressed={selected === key} {...dnd.cell(key)}
            onClick={() => onSelectDay(key)} onDoubleClick={() => canEdit && onAdd(key)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSelectDay(key); } }}
            className={clsx("min-h-14 cursor-pointer overflow-hidden rounded-xl p-1 sm:min-h-28 sm:p-1.5", inMonth ? "bg-surface-soft" : "bg-surface-soft/40 text-ink-2", selected === key && "ring-2 ring-accent", dnd.over === key && "bg-accent-soft ring-2 ring-accent/50", key === today && "font-bold")}>
            <span className={clsx("text-xs sm:text-sm", key === today && "text-accent-ink")}>{d.getDate()}</span>
            <div className="mt-1 hidden space-y-0.5 sm:block">{items.slice(0, 3).map((e) => <Chip key={e.id} e={e} onOpen={onOpen} dnd={dnd} compact />)}{items.length > 3 && <span className="block px-1 text-[11px] text-ink-2">+{items.length - 3} more</span>}</div>
            {items.length > 0 && <div aria-hidden className="mt-1 flex flex-wrap gap-0.5 sm:hidden">{items.slice(0, 3).map((e) => <span key={e.id} className={clsx("size-1.5 rounded-full", STATUS_DOT[e.status])} />)}</div>}
          </div>
        );
      })}
    </div>
  </>);
}

export function DayList({ items, onOpen, onAdd, date, canEdit }: { items: Entry[]; onOpen: (e: Entry) => void; onAdd: (d: string) => void; date: string; canEdit: boolean }) {
  return items.length ? (
    <ul className="space-y-2">{[...items].sort((a, b) => firstTime(a).localeCompare(firstTime(b))).map((e) => (
      <li key={e.id}><button onClick={() => onOpen(e)} className="flex min-h-11 w-full items-center gap-3 rounded-2xl bg-surface-soft p-3 text-left hover:bg-accent-soft">
        <span className="w-12 shrink-0 text-xs font-semibold tabular-nums text-accent-ink">{firstTime(e) || "—"}</span>
        <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{entryLabel(e)}</span><span className="text-[13px] text-ink-2">{e.post_code} · {LABEL(e.post_type)} · {e.platforms.map(LABEL).join(", ")}</span></span>
        {progress(e) && <span className="flex items-center gap-1 text-xs text-ink-2"><ListChecks className="size-3.5" aria-hidden />{progress(e)}</span>}
        <span className="flex items-center gap-1.5 text-xs text-ink-label"><span aria-hidden className={clsx("size-2 rounded-full", STATUS_DOT[e.status])} />{LABEL(e.status)}</span>
      </button></li>))}</ul>
  ) : <p className="rounded-2xl bg-surface-soft p-4 text-center text-sm text-ink-2">Nothing planned for this day.{canEdit && <> <button className="font-semibold text-accent-ink underline" onClick={() => onAdd(date)}>Add a post</button></>}</p>;
}

export function WeekView({ entries, cursor, today, canEdit, onOpen, onAdd, onMove, onSelectDay }: ViewProps) {
  const dnd = useDnd(canEdit, onMove);
  const map = byDate(entries);
  const start = weekStart(cursor);
  return (
    <div className="grid gap-2 md:grid-cols-7">
      {Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((d) => {
        const key = ymd(d), items = [...(map.get(key) ?? [])].sort((a, b) => firstTime(a).localeCompare(firstTime(b)));
        return (
          <section key={key} aria-label={key} {...dnd.cell(key)} onClick={() => onSelectDay(key)}
            className={clsx("min-h-24 rounded-2xl p-2 md:min-h-64", dnd.over === key ? "bg-accent-soft ring-2 ring-accent/50" : "bg-surface-soft", key === today && "ring-2 ring-accent")}>
            <div className="mb-2 flex items-center justify-between"><h3 className="text-sm font-semibold">{DOW[i(d)]} <span className="text-ink-2">{d.getDate()}</span></h3>
              {canEdit && <button aria-label={`Add post on ${key}`} onClick={(e) => { e.stopPropagation(); onAdd(key); }} className="grid size-9 place-items-center rounded-lg text-lg text-accent-ink hover:bg-accent-soft">+</button>}</div>
            <div className="space-y-1.5">{items.map((e) => (
              <div key={e.id} {...dnd.chip(e)} className="rounded-xl bg-surface p-2 shadow-card">
                <button onClick={(ev) => { ev.stopPropagation(); onOpen(e); }} className="block min-h-11 w-full text-left text-xs">
                  <span className="flex items-center gap-1.5 font-semibold"><span aria-hidden className={clsx("size-1.5 shrink-0 rounded-full", STATUS_DOT[e.status])} /><span className="truncate">{entryLabel(e)}</span></span>
                  <span className="text-ink-2">{[firstTime(e), LABEL(e.post_type)].filter(Boolean).join(" · ")}</span>
                </button></div>))}</div>
          </section>
        );
      })}
    </div>
  );
}
const i = (d: Date) => (d.getDay() + 6) % 7;

export function TableView({ entries, canEdit, onOpen, onDuplicate }: { entries: Entry[]; canEdit: boolean; onOpen: (e: Entry) => void; onDuplicate: (e: Entry) => void }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:-mx-5 sm:px-5">
      <table className="w-full min-w-[56rem] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">All posts in this calendar</caption>
        <thead><tr className="text-left text-xs text-ink-2">
          <th scope="col" className="sticky left-0 bg-surface py-2 pr-3 font-medium">Post</th>
          {["Date", "Type", "Platforms", "Time", "Hook", "Objective", "Tasks", "Status", ""].map((h) => <th key={h} scope="col" className="px-3 py-2 font-medium">{h || <span className="sr-only">Actions</span>}</th>)}
        </tr></thead>
        <tbody>{entries.map((e) => (
          <tr key={e.id} className="hover:bg-surface-soft/60">
            <th scope="row" className="sticky left-0 border-t border-divider bg-surface py-3 pr-3 text-left font-semibold tabular-nums"><button className="min-h-11 text-accent-ink underline-offset-2 hover:underline" onClick={() => onOpen(e)} aria-label={`Open ${e.post_code}`}>{e.post_code}</button></th>
            <td className="whitespace-nowrap border-t border-divider px-3 py-3"><time dateTime={e.planned_date}>{parseYmd(e.planned_date).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</time> <span className="text-ink-2">{e.day.slice(0, 3)}</span></td>
            <td className="border-t border-divider px-3 py-3">{LABEL(e.post_type)}</td>
            <td className="border-t border-divider px-3 py-3">{e.platforms.map(LABEL).join(", ")}</td>
            <td className="whitespace-nowrap border-t border-divider px-3 py-3 tabular-nums">{Object.entries(e.platform_times).map(([p, t]) => `${p.slice(0, 2).toUpperCase()} ${t}`).join(" · ") || "—"}</td>
            <td className="max-w-64 truncate border-t border-divider px-3 py-3 font-medium">{entryLabel(e)}</td>
            <td className="max-w-40 truncate border-t border-divider px-3 py-3 text-ink-2">{e.objective || "—"}</td>
            <td className="border-t border-divider px-3 py-3 tabular-nums">{progress(e) || "—"}</td>
            <td className="whitespace-nowrap border-t border-divider px-3 py-3"><span className="inline-flex items-center gap-1.5"><span aria-hidden className={clsx("size-2 rounded-full", STATUS_DOT[e.status])} />{LABEL(e.status)}</span></td>
            <td className="border-t border-divider px-3 py-1.5 text-right">{canEdit && <Button variant="ghost" aria-label={`Duplicate ${e.post_code}`} onClick={() => onDuplicate(e)}><Copy className="size-4" aria-hidden /></Button>}</td>
          </tr>))}</tbody>
      </table>
    </div>
  );
}
