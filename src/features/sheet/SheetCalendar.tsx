import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowLeft, Columns3, Copy, Plus, Redo2, Rows3, SlidersHorizontal, Trash2, Undo2, Upload, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Divider, Label, Pick, SearchBox, tb, tbGhost, tbIcon } from "./toolbar";
import { Button, Card, ErrorNote, Field, Input, Modal, Popover, Select, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { useBrands } from "../brands/hooks";
import { useCalendars, useDeleteCalendar } from "../calendar/hooks";
import { atLeast, useCurrentWorkspace } from "../workspace/hooks";
import { Discussion } from "../collab/Discussion";
import { ColumnPanel } from "./ColumnPanel";
import { blank, toText, useRowEditor, useRows, useSheet, type Col, type Row, type SheetCfg, type Tab } from "./data";
import { ExportMenu } from "./ExportMenu";
import { FieldInput } from "./fields";
import { Grid, type Filters, type Selection, type Sort } from "./Grid";
import { ImportFlow } from "./ImportFlow";
import { DayView, KanbanView, MonthView, ViewSettings, WeekView, effectiveDates, titleOf } from "./Views";

type View = "sheet" | "month" | "week" | "day" | "kanban";
const VIEWS: [View, string][] = [["sheet", "Spreadsheet"], ["month", "Month"], ["week", "Week"], ["day", "Day"], ["kanban", "Board"]];
const seg = (on: boolean) => clsx("h-8 shrink-0 rounded-lg px-3 text-sm font-semibold transition-colors", on ? "bg-surface text-accent-ink shadow-card" : "text-ink-2 hover:text-ink");
const byPos = (a: { position: number }, b: { position: number }) => a.position - b.position;

function RowPanel({ row, cols, members, canEdit, onClose, onSet, onDelete }: { row: Row; cols: Col[]; members: string[]; canEdit: boolean; onClose: () => void; onSet: (key: string, v: Row["cells"][string]) => void; onDelete: () => void }) {
  return (
    <aside aria-label="Edit post" className="fixed inset-y-0 right-0 z-40 w-full max-w-md space-y-3 overflow-y-auto border-l border-border-soft bg-surface p-5 shadow-card">
      <div className="flex items-center justify-between"><h2 className="font-display text-lg font-bold">Edit row</h2><button type="button" aria-label="Close" onClick={onClose} className="grid size-9 place-items-center rounded-lg hover:bg-accent-soft"><X className="size-5" aria-hidden /></button></div>
      {cols.map((c) => <Field key={c.key} label={c.name}>{canEdit ? <FieldInput key={c.key + toText(row.cells[c.key])} variant="form" col={c} value={row.cells[c.key]} members={members} onCommit={(v) => onSet(c.key, v)} /> : <p className="text-sm">{toText(row.cells[c.key]) || "—"}</p>}</Field>)}
      <Discussion type="row" id={row.id} />
      {canEdit && <Button variant="danger" onClick={() => confirm("Delete this row?") && onDelete()}><Trash2 className="size-4" aria-hidden />Delete row</Button>}
    </aside>
  );
}

function DuplicateModal({ calId, name, onClose }: { calId: string; name: string; onClose: () => void }) {
  const { ws } = useCurrentWorkspace();
  const brands = useBrands();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [f, setF] = useState({ name: `${name} (copy)`, brand_id: "", with_rows: false });
  const m = useMutation({ mutationFn: () => api<{ id: string }>(`/workspaces/${ws!.id}/calendars/${calId}/duplicate`, { method: "POST", json: { ...f, brand_id: f.brand_id || null } }), onSuccess: (c) => { qc.invalidateQueries({ queryKey: ["calendars"] }); nav(`/calendar/${c.id}`); onClose(); } });
  return (
    <Modal title="Duplicate calendar" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
        <p className="text-sm text-ink-2">Copies the columns, types, dropdown options, defaults and view settings, so you can reuse the structure for another brand or month.</p>
        <Field label="New calendar name"><Input required value={f.name} maxLength={120} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Brand"><Select value={f.brand_id} onChange={(e) => setF({ ...f, brand_id: e.target.value })}><option value="">No brand</option>{brands.data?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.with_rows} onChange={(e) => setF({ ...f, with_rows: e.target.checked })} />Also copy the rows</label>
        <ErrorNote error={m.error} /><div className="text-right"><Button type="submit" loading={m.isPending}>Duplicate</Button></div>
      </form>
    </Modal>
  );
}

export function SheetCalendar({ calId }: { calId: string }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const nav = useNavigate();
  const loc = useLocation();
  const canEdit = atLeast(ws, "editor");
  const doc = useSheet(calId);
  const cals = useCalendars();
  const brands = useBrands();
  const [tabId, setTabId] = useState<string | null>(null);
  const tab: Tab | undefined = doc.data?.sheets.find((s) => s.id === tabId) ?? doc.data?.sheets[0];
  const rowsQ = useRows(tab?.id);
  const rows = useMemo(() => [...(rowsQ.data ?? [])].sort(byPos), [rowsQ.data]);
  const ed = useRowEditor(tab?.id);
  const members = useQuery({ queryKey: ["members", ws?.id], queryFn: () => api<{ full_name: string }[]>(`/workspaces/${ws!.id}/members`), enabled: !!ws });
  const [view, setView] = useState<View>("sheet");
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<Filters>({});
  const [sort, setSort] = useState<Sort>(null);
  const [sel, setSel] = useState<Selection>({ rows: [], cols: [] });
  const [panelCol, setPanelCol] = useState<string | null>(null);
  const [openRow, setOpenRow] = useState<string | null>(null);
  const [importing, setImporting] = useState<boolean>(!!(loc.state as { import?: boolean } | null)?.import);
  const [dup, setDup] = useState(false);
  const delCal = useDeleteCalendar(() => nav("/calendar"));
  const [renaming, setRenaming] = useState<string | null>(null);
  useEffect(() => { setFilters({}); setSort(null); setSearch(""); setOpenRow(null); setPanelCol(null); }, [tab?.id]);

  const cols = useMemo(() => [...(tab?.columns ?? [])].sort(byPos), [tab]);
  const visible = cols.filter((c) => !c.hidden);
  const cfg: SheetCfg = tab?.config ?? {};
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    let r = rows.filter((row) => {
      if (q && !cols.some((c) => toText(row.cells[c.key]).toLowerCase().includes(q))) return false;
      return Object.entries(filters).every(([k, f]) => { const t = toText(row.cells[k]); return (!f.text || t.toLowerCase().includes(f.text.toLowerCase())) && (!f.values.length || f.values.includes(t)); });
    });
    if (sort) { const c = cols.find((x) => x.key === sort.key); const num = c?.type === "number"; r = [...r].sort((a, b) => { const x = a.cells[sort.key], y = b.cells[sort.key]; if (blank(x) !== blank(y)) return blank(x) ? 1 : -1; const d = num ? Number(x) - Number(y) : toText(x).localeCompare(toText(y), undefined, { numeric: true }); return sort.dir === "asc" ? d : -d; }); }
    return r;
  }, [rows, cols, search, filters, sort]);

  const done = () => qc.invalidateQueries({ queryKey: ["sheet", ws?.id] });
  const sheetUrl = `/workspaces/${ws!.id}/sheets/${tab?.id}`;
  const setTabData = (fn: (t: Tab) => Tab) => qc.setQueryData(["sheet", ws?.id, calId], (d: typeof doc.data) => d && { ...d, sheets: d.sheets.map((s) => (s.id === tab?.id ? fn(s) : s)) });
  const patchCol = useMutation({ mutationFn: ({ key, p }: { key: string; p: Partial<Col> }) => api(`${sheetUrl}/columns/${key}`, { method: "PATCH", json: p }), onSuccess: done });
  const delCol = useMutation({ mutationFn: (key: string) => api(`${sheetUrl}/columns/${key}`, { method: "DELETE" }), onSuccess: () => { done(); qc.invalidateQueries({ queryKey: ["sheet-rows"] }); } });
  const addCol = useMutation({ mutationFn: (after?: string) => api<Col>(`${sheetUrl}/columns`, { method: "POST", json: { name: `Column ${cols.length + 1}`, type: "text", after_key: after } }), onSuccess: (c) => { done(); setPanelCol(c.key); } });
  const order = useMutation({ mutationFn: (keys: string[]) => api(`${sheetUrl}/columns-order`, { method: "PUT", json: { keys } }), onSuccess: done });
  const cfgM = useMutation({ mutationFn: (p: Partial<SheetCfg>) => api(sheetUrl, { method: "PATCH", json: { config: p } }), onSuccess: done });
  const addTab = useMutation({ mutationFn: () => api<Tab>(`/workspaces/${ws!.id}/calendars/${calId}/sheets`, { method: "POST", json: { name: `Sheet ${(doc.data?.sheets.length ?? 0) + 1}` } }), onSuccess: (t) => { done(); setTabId(t.id); } });
  const renameTab = useMutation({ mutationFn: (v: { id: string; name: string }) => api(`/workspaces/${ws!.id}/sheets/${v.id}`, { method: "PATCH", json: { name: v.name } }), onSuccess: done });
  const delTab = useMutation({ mutationFn: (id: string) => api(`/workspaces/${ws!.id}/sheets/${id}`, { method: "DELETE" }), onSuccess: () => { setTabId(null); done(); qc.invalidateQueries({ queryKey: ["calendars"] }); } });
  const brand = useMutation({ mutationFn: (id: string) => api(`/workspaces/${ws!.id}/calendars/${calId}`, { method: "PATCH", json: { brand_id: id || null } }), onSuccess: () => { done(); qc.invalidateQueries({ queryKey: ["calendars"] }); } });

  const actions = {
    run: ed.run,
    patchColumn: (key: string, p: Partial<Col>) => { setTabData((t) => ({ ...t, columns: t.columns.map((c) => (c.key === key ? { ...c, ...p } : c)) })); patchCol.mutate({ key, p }); },
    moveColumn: (from: string, to: string) => { const keys = cols.map((c) => c.key).filter((k) => k !== from); keys.splice(keys.indexOf(to), 0, from); setTabData((t) => ({ ...t, columns: t.columns.map((c) => ({ ...c, position: keys.indexOf(c.key) })) })); order.mutate(keys); },
    deleteColumn: (key: string) => delCol.mutate(key),
    openSettings: setPanelCol,
    addColumn: (after?: string) => addCol.mutate(after),
    setSort, setFilter: (key: string, f: Filters[string] | null) => setFilters((s) => { const n = { ...s }; if (f && (f.text || f.values.length)) n[key] = f; else delete n[key]; return n; }),
  };
  const addRow = (cells: Record<string, string> = {}) => ed.run([{ op: "add", after: "end", cells }]);
  const calOthers = (cals.data ?? []).filter((c) => c.layout === "sheet" && c.id !== calId).map((c) => ({ id: c.id, name: c.name }));
  const openedRow = rows.find((r) => r.id === openRow);
  const filterCount = Object.keys(filters).length;
  const viewProps = { cols, all: rows, shown, cfg, canEdit, onOpen: setOpenRow, onAdd: addRow, onSetCell: (id: string, key: string, v: string | null) => ed.run([{ op: "set", id, cells: { [key]: v } }]) };
  void effectiveDates; void titleOf;

  if (doc.isLoading) return <div className="grid place-items-center py-16"><Spinner /></div>;
  if (!doc.data) return <ErrorNote error={doc.error} />;
  const c = doc.data.calendar;
  const status = ed.save === "saving" ? "Saving…" : ed.save === "error" ? "Not saved" : "All changes saved";
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Link to="/calendar" aria-label="All calendars" className={clsx(tbGhost, tbIcon)}><ArrowLeft className="size-[18px]" aria-hidden /></Link>
        <Pick aria-label="Calendar" value={calId} onChange={(e) => nav(`/calendar/${e.target.value}`)} className="min-w-0 flex-1 basis-40 sm:flex-none sm:basis-auto sm:w-48">{[{ id: calId, name: c.name }, ...calOthers].map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Pick>
        {canEdit && <Pick aria-label="Brand" value={c.brand_id ?? ""} onChange={(e) => brand.mutate(e.target.value)} className="min-w-0 flex-1 basis-32 sm:flex-none sm:basis-auto sm:w-32"><option value="">No brand</option>{brands.data?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Pick>}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <span role="status" aria-live="polite" className={clsx("whitespace-nowrap text-xs", ed.save === "error" ? "font-semibold text-danger" : "text-ink-2")}><span aria-hidden className={clsx("mr-1.5 inline-block size-2 rounded-full align-middle lg:hidden", ed.save === "error" ? "bg-danger" : ed.save === "saving" ? "bg-warn" : "bg-pos")} /><span className="max-lg:sr-only">{status}</span>{ed.save === "error" && <> · {ed.error} <button className="underline" onClick={ed.retry}>Reload</button></>}</span>
          {canEdit && <>
            <button type="button" aria-label="Undo" title="Undo (Ctrl+Z)" disabled={!ed.canUndo} onClick={ed.undo} className={clsx(tbGhost, tbIcon)}><Undo2 className="size-4" aria-hidden /></button>
            <button type="button" aria-label="Redo" title="Redo (Ctrl+Y)" disabled={!ed.canRedo} onClick={ed.redo} className={clsx(tbGhost, tbIcon)}><Redo2 className="size-4" aria-hidden /></button>
            <Divider />
            <button type="button" aria-label="Duplicate" title="Duplicate calendar" onClick={() => setDup(true)} className={clsx(tb, tbIcon)}><Copy className="size-4" aria-hidden /></button>
            {atLeast(ws, "manager") && <button type="button" aria-label="Delete calendar" title="Delete calendar" disabled={delCal.isPending} onClick={() => delCal.ask(calId, c.name)} className={clsx(tb, tbIcon, "hover:text-danger")}><Trash2 className="size-4" aria-hidden /></button>}
            {sel.rows.length > 0 && <button type="button" aria-label="Delete selected rows" onClick={() => { if (confirm(`Delete ${sel.rows.length} row${sel.rows.length > 1 ? "s" : ""}?`)) { ed.run(sel.rows.map((id) => ({ op: "delete" as const, id }))); setSel({ rows: [], cols: [] }); } }} className={clsx(tb, "text-danger")}><Trash2 className="size-4" aria-hidden /><Label>Delete {sel.rows.length} row{sel.rows.length > 1 ? "s" : ""}</Label></button>}
            <button type="button" aria-label="Import Excel" title="Import Excel" onClick={() => setImporting(true)} className={tb}><Upload className="size-4" aria-hidden /><Label>Import Excel</Label></button></>}
          {tab && <ExportMenu calId={calId} calName={c.name} tab={tab} shownIds={shown.map((r) => r.id)} selection={sel} others={calOthers} />}
        </div>
      </div>

      {tab ? (<>
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="View" className="flex h-10 max-w-full shrink-0 snap-x items-center gap-0.5 overflow-x-auto rounded-xl bg-surface-soft p-1">{VIEWS.map(([v, l]) => <button key={v} aria-pressed={view === v} onClick={() => setView(v)} className={seg(view === v)}>{l}</button>)}</div>
          <SearchBox aria-label="Search calendar" placeholder="Search…" value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-0 flex-1 basis-40 sm:max-w-64" />
          {(filterCount > 0 || sort) && <button type="button" className={tbGhost} onClick={() => { setFilters({}); setSort(null); }}>Clear {filterCount ? `${filterCount} filter${filterCount > 1 ? "s" : ""}` : "sort"}</button>}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {canEdit && <>
              <button type="button" aria-label="Add row" title="Add row" onClick={() => addRow()} className={tb}><Rows3 className="size-4" aria-hidden /><Label>Add row</Label></button>
              <button type="button" aria-label="Add column" title="Add column" onClick={() => actions.addColumn(cols.at(-1)?.key)} className={tb}><Columns3 className="size-4" aria-hidden /><Label>Add column</Label></button></>}
            {cols.some((x) => x.hidden) && <Popover align="right" trigger={({ toggle }) => <button type="button" className={tbGhost} onClick={toggle}>{cols.filter((x) => x.hidden).length} hidden</button>}>{() => <div className="w-56 p-1">{cols.filter((x) => x.hidden).map((x) => <button key={x.key} className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-sm hover:bg-accent-soft" onClick={() => actions.patchColumn(x.key, { hidden: false })}>{x.name}<span className="text-xs text-accent-ink">Show</span></button>)}</div>}</Popover>}
            {view !== "sheet" && canEdit && <Popover align="right" trigger={({ toggle }) => <button type="button" aria-label="View settings" className={tbGhost} onClick={toggle}><SlidersHorizontal className="size-4" aria-hidden /><Label>View settings</Label></button>}>{() => <ViewSettings cols={cols} cfg={cfg} onChange={(p) => { setTabData((t) => ({ ...t, config: { ...t.config, ...p } })); cfgM.mutate(p); }} />}</Popover>}
          </div>
        </div>

        {rowsQ.isLoading ? <div className="grid place-items-center py-16"><Spinner /></div> : view === "sheet" ? (
          <Grid cols={visible} shown={shown} allRows={rows} canEdit={canEdit} members={(members.data ?? []).map((m) => m.full_name)} filters={filters} sort={sort} actions={actions} onSelect={setSel} height="clamp(22rem, calc(100dvh - 20rem), 70rem)" />
        ) : <Card className="p-4">{view === "month" ? <MonthView {...viewProps} /> : view === "week" ? <WeekView {...viewProps} /> : view === "day" ? <DayView {...viewProps} /> : <KanbanView {...viewProps} />}</Card>}

        <div className="flex flex-wrap items-center gap-x-2 gap-y-1"><div role="tablist" aria-label="Worksheets" className="flex flex-wrap items-center gap-1">
          {doc.data.sheets.map((s) => (
            <div key={s.id} className={clsx("flex items-center rounded-xl text-sm font-semibold", s.id === tab.id ? "bg-surface text-accent-ink shadow-card" : "bg-surface-soft text-ink-2")}>
              {renaming === s.id ? <input autoFocus aria-label="Worksheet name" defaultValue={s.name} maxLength={120} className="h-10 w-36 rounded-xl bg-surface px-3 text-sm" onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== s.name) renameTab.mutate({ id: s.id, name: v }); setRenaming(null); }} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); if (e.key === "Escape") setRenaming(null); }} />
                : <button role="tab" aria-selected={s.id === tab.id} onClick={() => setTabId(s.id)} onDoubleClick={() => canEdit && setRenaming(s.id)} title={canEdit ? "Double-click to rename" : undefined} className="min-h-10 px-3.5">{s.name} <span className="font-normal text-ink-2">({s.row_count})</span></button>}
              {canEdit && s.id === tab.id && doc.data.sheets.length > 1 && <button type="button" aria-label={`Delete worksheet ${s.name}`} onClick={() => confirm(`Delete worksheet “${s.name}” and its rows?`) && delTab.mutate(s.id)} className="mr-1 grid size-7 place-items-center rounded-lg hover:bg-accent-soft"><X className="size-3.5" aria-hidden /></button>}
            </div>))}
          {canEdit && <Button variant="ghost" aria-label="Add worksheet" onClick={() => addTab.mutate()}><Plus className="size-4" aria-hidden /></Button>}
        </div>
          <span className="ml-auto text-xs tabular-nums text-ink-2">{shown.length === rows.length ? `${rows.length} rows` : `${shown.length} of ${rows.length} rows`}</span>
        </div>
      </>) : (
        <Card className="p-10 text-center"><p className="font-semibold">This calendar has no worksheets yet.</p><p className="mt-1 text-sm text-ink-2">Import an Excel file or add a worksheet to start.</p>
          {canEdit && <div className="mt-4 flex justify-center gap-2"><Button onClick={() => setImporting(true)}><Upload className="size-4" aria-hidden />Import Excel</Button><Button variant="secondary" onClick={() => addTab.mutate()}>New worksheet</Button></div>}</Card>
      )}
      <ErrorNote error={patchCol.error ?? delCol.error ?? addCol.error ?? order.error ?? addTab.error ?? delTab.error} />

      {panelCol && tab && cols.find((x) => x.key === panelCol) && <ColumnPanel key={panelCol} col={cols.find((x) => x.key === panelCol)!} onClose={() => setPanelCol(null)} onSave={(p) => actions.patchColumn(panelCol, p)} onDelete={() => { actions.deleteColumn(panelCol); setPanelCol(null); }} />}
      {openedRow && <RowPanel row={openedRow} cols={visible} members={(members.data ?? []).map((m) => m.full_name)} canEdit={canEdit} onClose={() => setOpenRow(null)} onSet={(key, v) => ed.run([{ op: "set", id: openedRow.id, cells: { [key]: v } }])} onDelete={() => { ed.run([{ op: "delete", id: openedRow.id }]); setOpenRow(null); }} />}
      {importing && <ImportFlow calId={calId} worksheets={doc.data.sheets} onClose={() => setImporting(false)} />}
      {dup && <DuplicateModal calId={calId} name={c.name} onClose={() => setDup(false)} />}
    </div>
  );
}
