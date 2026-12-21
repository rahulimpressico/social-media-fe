import clsx from "clsx";
import { ArrowDown, ArrowUp, ChevronDown, EyeOff, Filter as FilterIcon, Plus, Settings2, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { blank, check, parseInput, toText, type Col, type Op, type Row, type Val } from "./data";
import { CellView, FieldInput } from "./fields";

export type Filter = { text: string; values: string[] };
export type Filters = Record<string, Filter>;
export type Sort = { key: string; dir: "asc" | "desc" } | null;
type Pos = { r: number; c: number };
export type Selection = { rows: string[]; cols: string[] };

const ROW_H = 36, HEAD_H = 40, GUTTER = 56;
const csv = (s: string) => (/[\t\n"]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);

/** Excel-style TSV (quoted cells may contain tabs and newlines) -> matrix. */
export function parseTsv(t: string): string[][] {
  const rows: string[][] = [[]];
  let cell = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (q) { if (ch === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"' && !cell) q = true;
    else if (ch === "\t") { rows[rows.length - 1].push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && t[i + 1] === "\n") i++; rows[rows.length - 1].push(cell); cell = ""; rows.push([]); }
    else cell += ch;
  }
  if (cell || rows[rows.length - 1].length) rows[rows.length - 1].push(cell); else rows.pop();
  return rows;
}

export type GridActions = {
  run: (ops: Op[]) => void;
  patchColumn: (key: string, p: Partial<Col>) => void;
  moveColumn: (from: string, to: string) => void;
  deleteColumn: (key: string) => void;
  openSettings: (key: string) => void;
  addColumn: (afterKey?: string) => void;
  setSort: (s: Sort) => void;
  setFilter: (key: string, f: Filter | null) => void;
};

type Menu = { x: number; y: number; kind: "col"; key: string } | { x: number; y: number; kind: "row"; index: number } | null;

export function Grid({ cols, shown, allRows, canEdit, members, filters, sort, actions, onSelect, height }: {
  cols: Col[]; shown: Row[]; allRows: Row[]; canEdit: boolean; members: string[]; filters: Filters; sort: Sort; actions: GridActions; onSelect: (s: Selection) => void; height: string;
}) {
  const [anchor, setAnchor] = useState<Pos>({ r: 0, c: 0 });
  const [focus, setFocus] = useState<Pos>({ r: 0, c: 0 });
  const [editing, setEditing] = useState<{ r: number; c: number; initial?: string } | null>(null);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [menu, setMenu] = useState<Menu>(null);
  const [scroll, setScroll] = useState({ top: 0, h: 800 });
  const [msg, setMsg] = useState("");
  const wrap = useRef<HTMLDivElement>(null);
  const drag = useRef<string | null>(null);
  const selecting = useRef(false);
  const latest = useRef({ shown, cols });
  latest.current = { shown, cols };
  const w = (c: Col) => widths[c.key] ?? c.width;
  const lefts = useMemo(() => { let x = GUTTER; return cols.map((c) => { const l = x; x += widths[c.key] ?? c.width; return l; }); }, [cols, widths]);
  const total = (lefts.at(-1) ?? GUTTER) + (cols.length ? w(cols.at(-1)!) : 0) + 56;

  const r0 = Math.min(anchor.r, focus.r), r1 = Math.max(anchor.r, focus.r), c0 = Math.min(anchor.c, focus.c), c1 = Math.max(anchor.c, focus.c);
  const inSel = (r: number, c: number) => r >= r0 && r <= r1 && c >= c0 && c <= c1;
  useEffect(() => {
    onSelect({ rows: shown.slice(r0, r1 + 1).map((r) => r.id), cols: cols.slice(c0, c1 + 1).map((c) => c.key) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [r0, r1, c0, c1, shown.length, cols.length]);
  useEffect(() => { const up = () => { selecting.current = false; }; window.addEventListener("mouseup", up); return () => window.removeEventListener("mouseup", up); }, []);
  useEffect(() => {
    if (!menu) return;
    const close = (e: Event) => { if (!(e.target as HTMLElement).closest?.("[data-menu]")) setMenu(null); };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null);
    window.addEventListener("mousedown", close); window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("mousedown", close); window.removeEventListener("keydown", esc); };
  }, [menu]);

  const clamp = (p: Pos): Pos => ({ r: Math.max(0, Math.min(shown.length - 1, p.r)), c: Math.max(0, Math.min(cols.length - 1, p.c)) });
  const move = (dr: number, dc: number, extend = false) => {
    const p = clamp({ r: focus.r + dr, c: focus.c + dc });
    setFocus(p);
    if (!extend) setAnchor(p);
    const y = p.r * ROW_H, el = wrap.current;
    if (el) { if (y < el.scrollTop) el.scrollTop = y; else if (y + ROW_H + HEAD_H > el.scrollTop + el.clientHeight) el.scrollTop = y + ROW_H + HEAD_H - el.clientHeight; }
  };

  const setCell = (r: number, c: number, v: Val) => {
    const row = latest.current.shown[r], col = latest.current.cols[c];
    if (!row || !col || !canEdit) return;
    const old = row.cells[col.key];
    if ((blank(old) && blank(v)) || toText(old) === toText(v)) return;
    actions.run([{ op: "set", id: row.id, cells: { [col.key]: v }, ...(row.links[col.key] ? { links: { [col.key]: null } } : {}) }]);
  };
  const clearSel = () => {
    const ops: Op[] = [];
    for (let r = r0; r <= r1; r++) { const cells = Object.fromEntries(cols.slice(c0, c1 + 1).filter((c) => !blank(shown[r]?.cells[c.key])).map((c) => [c.key, null])); if (shown[r] && Object.keys(cells).length) ops.push({ op: "set", id: shown[r].id, cells }); }
    if (ops.length) actions.run(ops);
  };
  const selText = () => shown.slice(r0, r1 + 1).map((row) => cols.slice(c0, c1 + 1).map((c) => csv(toText(row.cells[c.key]))).join("\t")).join("\n");

  const onCopy = (e: React.ClipboardEvent, cut = false) => {
    if (editing) return;
    e.clipboardData.setData("text/plain", selText());
    e.preventDefault();
    if (cut && canEdit) clearSel();
  };
  const onPaste = (e: React.ClipboardEvent) => {
    if (editing || !canEdit) return;
    const m = parseTsv(e.clipboardData.getData("text/plain"));
    if (!m.length) return;
    e.preventDefault();
    const fill = m.length === 1 && m[0].length === 1 && (r1 > r0 || c1 > c0);
    const R = fill ? r1 - r0 + 1 : m.length, C = fill ? c1 - c0 + 1 : Math.max(...m.map((x) => x.length));
    const ops: Op[] = [], fresh: Record<number, Record<string, Val>> = {};
    for (let i = 0; i < R; i++) for (let j = 0; j < C; j++) {
      const col = cols[c0 + j], row = shown[r0 + i];
      if (!col) continue;
      const v = parseInput(col, fill ? m[0][0] : (m[i][j] ?? ""));
      if (row) ops.push({ op: "set", id: row.id, cells: { [col.key]: v } });
      else if (!blank(v)) (fresh[i] ??= {})[col.key] = v;
    }
    Object.keys(fresh).map(Number).sort((a, b) => a - b).forEach((i) => ops.push({ op: "add", cells: fresh[i], after: "end", defaults: false }));
    if (ops.length) { actions.run(ops); setMsg(`Pasted ${R} × ${C}`); }
  };

  const insert = (index: number, below: boolean, copy = false) => {
    const ref = shown[index];
    const after = below ? ref?.id : shown[index - 1]?.id ?? "start";
    actions.run([{ op: "add", after, cells: copy && ref ? { ...ref.cells } : {}, defaults: !copy }]);
  };
  const delRows = (from: number, to: number) => { const ids = shown.slice(Math.min(from, to), Math.max(from, to) + 1).map((r) => r.id); if (ids.length && confirm(`Delete ${ids.length} row${ids.length > 1 ? "s" : ""}?`)) actions.run(ids.map((id) => ({ op: "delete" as const, id }))); };

  const onKey = (e: React.KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    if (editing) { if (e.key === "Enter") { if (e.defaultPrevented) move(e.shiftKey ? -1 : 1, 0); } else if (e.key === "Tab") { e.preventDefault(); move(0, e.shiftKey ? -1 : 1); } if (e.key === "Enter" || e.key === "Tab" || e.key === "Escape") wrap.current?.focus(); return; }
    if (!cols.length || !shown.length) return;
    const col = cols[focus.c];
    if (mod && e.key.toLowerCase() === "a") { e.preventDefault(); setAnchor({ r: 0, c: 0 }); setFocus({ r: shown.length - 1, c: cols.length - 1 }); }
    else if (e.key === "ArrowDown") { e.preventDefault(); move(1, 0, e.shiftKey); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1, 0, e.shiftKey); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); move(0, -1, e.shiftKey); }
    else if (e.key === "ArrowRight") { e.preventDefault(); move(0, 1, e.shiftKey); }
    else if (e.key === "Tab") { e.preventDefault(); move(0, e.shiftKey ? -1 : 1); }
    else if (e.key === "Enter" || e.key === "F2") { e.preventDefault(); if (canEdit) setEditing({ r: focus.r, c: focus.c }); }
    else if (e.key === " " && col.type === "checkbox") { e.preventDefault(); setCell(focus.r, focus.c, !shown[focus.r].cells[col.key]); }
    else if ((e.key === "Delete" || e.key === "Backspace") && canEdit) { e.preventDefault(); clearSel(); }
    else if (!mod && !e.altKey && e.key.length === 1 && canEdit && !["checkbox", "dropdown", "status", "multi_select"].includes(col.type)) { setEditing({ r: focus.r, c: focus.c, initial: e.key }); e.preventDefault(); }
  };

  const start = Math.max(0, Math.floor(scroll.top / ROW_H) - 6), end = Math.min(shown.length, start + Math.ceil(scroll.h / ROW_H) + 12);
  const distinct = (key: string) => Array.from(new Set(allRows.map((r) => toText(r.cells[key])).filter(Boolean))).slice(0, 200).sort((a, b) => a.localeCompare(b));
  const mcol = menu?.kind === "col" ? cols.find((c) => c.key === menu.key) : undefined;

  return (
    <div className="relative">
      <div ref={wrap} role="grid" aria-label="Calendar spreadsheet" aria-rowcount={shown.length + 1} aria-colcount={cols.length} tabIndex={0} onKeyDown={onKey} onCopy={(e) => onCopy(e)} onCut={(e) => onCopy(e, true)} onPaste={onPaste}
        onScroll={(e) => setScroll({ top: e.currentTarget.scrollTop, h: e.currentTarget.clientHeight || 800 })}
        className="overflow-auto rounded-2xl border border-border-soft bg-surface outline-none focus-visible:ring-[3px] focus-visible:ring-accent/25" style={{ height }}>
        <div style={{ width: total, minHeight: HEAD_H + shown.length * ROW_H }} className="relative text-sm">
          <div role="row" className="sticky top-0 z-20 flex border-b border-border-soft bg-surface-soft" style={{ height: HEAD_H, width: total }}>
            <div className="sticky left-0 z-30 shrink-0 border-r border-border-soft bg-surface-soft" style={{ width: GUTTER }} />
            {cols.map((c, i) => {
              const f = filters[c.key], s = sort?.key === c.key ? sort.dir : null;
              return (
                <div key={c.key} role="columnheader" aria-sort={s === "asc" ? "ascending" : s === "desc" ? "descending" : "none"} draggable={canEdit} onDragStart={() => { drag.current = c.key; }} onDragOver={(e) => drag.current && e.preventDefault()}
                  onDrop={() => { if (drag.current && drag.current !== c.key) actions.moveColumn(drag.current, c.key); drag.current = null; }}
                  onClick={() => { setAnchor({ r: 0, c: i }); setFocus({ r: Math.max(0, shown.length - 1), c: i }); }}
                  className={clsx("relative flex shrink-0 cursor-pointer items-center gap-1 border-r border-border-soft px-2 font-semibold", c0 <= i && i <= c1 && r0 === 0 && r1 === shown.length - 1 && shown.length > 0 && "bg-accent-soft")} style={{ width: w(c) }}>
                  <span className="truncate" title={c.name}>{c.name}{c.required && <span className="text-danger" aria-label="required"> *</span>}</span>
                  {(f || s) && <FilterIcon aria-hidden className="size-3.5 shrink-0 text-accent-ink" />}
                  {s && (s === "asc" ? <ArrowUp aria-hidden className="size-3.5 shrink-0 text-accent-ink" /> : <ArrowDown aria-hidden className="size-3.5 shrink-0 text-accent-ink" />)}
                  <button type="button" aria-label={`${c.name} column menu`} onClick={(e) => { e.stopPropagation(); const b = e.currentTarget.getBoundingClientRect(); setMenu({ x: Math.min(b.left, window.innerWidth - 280), y: b.bottom + 4, kind: "col", key: c.key }); }} className="ml-auto grid size-6 shrink-0 place-items-center rounded hover:bg-accent-soft"><ChevronDown className="size-4" aria-hidden /></button>
                  <span role="separator" aria-label={`Resize ${c.name}`} onClick={(e) => e.stopPropagation()} draggable={false}
                    onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); const x0 = e.clientX, w0 = w(c); let last = w0; const mv = (ev: MouseEvent) => { last = Math.max(50, Math.min(900, w0 + ev.clientX - x0)); setWidths((s) => ({ ...s, [c.key]: last })); }; const up = () => { window.removeEventListener("mousemove", mv); window.removeEventListener("mouseup", up); if (last !== w0 && canEdit) actions.patchColumn(c.key, { width: last }); }; window.addEventListener("mousemove", mv); window.addEventListener("mouseup", up); }}
                    className="absolute right-0 top-0 h-full w-1.5 cursor-col-resize hover:bg-accent/40" />
                </div>
              );
            })}
            {canEdit && <button type="button" aria-label="Add column" onClick={() => actions.addColumn(cols.at(-1)?.key)} className="grid w-14 shrink-0 place-items-center text-ink-2 hover:bg-accent-soft"><Plus className="size-4" aria-hidden /></button>}
          </div>
          {shown.slice(start, end).map((row, k) => {
            const r = start + k, selRow = r >= r0 && r <= r1 && c0 === 0 && c1 === cols.length - 1;
            const hasData = Object.keys(row.cells).length > 0;
            return (
              <div key={row.id} role="row" aria-rowindex={r + 2} className="absolute flex border-b border-divider" style={{ top: HEAD_H + r * ROW_H, height: ROW_H, width: total }}>
                <div role="rowheader" onMouseDown={(e) => { if (e.shiftKey) setFocus({ r, c: cols.length - 1 }); else { setAnchor({ r, c: 0 }); setFocus({ r, c: cols.length - 1 }); } wrap.current?.focus(); }}
                  onContextMenu={(e) => { e.preventDefault(); if (!selRow) { setAnchor({ r, c: 0 }); setFocus({ r, c: cols.length - 1 }); } setMenu({ x: Math.min(e.clientX, window.innerWidth - 220), y: e.clientY, kind: "row", index: r }); }}
                  className={clsx("sticky left-0 z-10 flex shrink-0 cursor-pointer items-center justify-center border-r border-border-soft text-xs tabular-nums", selRow ? "bg-accent text-white" : "bg-surface-soft text-ink-2")} style={{ width: GUTTER }}>{r + 1}</div>
                {cols.map((c, i) => {
                  const v = row.cells[c.key], err = check(c, v) ?? (c.required && blank(v) && hasData ? "Required" : null);
                  const ed = editing?.r === r && editing.c === i, sel = inSel(r, i), isFocus = focus.r === r && focus.c === i;
                  return (
                    <div key={c.key} role="gridcell" aria-selected={sel} aria-invalid={!!err} title={err ?? undefined}
                      onMouseDown={(e) => { if (e.button || ed) return; wrap.current?.focus(); selecting.current = true; if (e.shiftKey) setFocus({ r, c: i }); else { setAnchor({ r, c: i }); setFocus({ r, c: i }); } }}
                      onMouseEnter={() => selecting.current && !editing && setFocus({ r, c: i })} onDoubleClick={() => canEdit && !["checkbox"].includes(c.type) && setEditing({ r, c: i })}
                      className={clsx("relative flex shrink-0 items-center overflow-hidden border-r border-divider px-2", sel && !isFocus && "bg-accent-soft/60", isFocus && "outline outline-2 -outline-offset-2 outline-accent", err && "shadow-[inset_0_-2px_0_var(--color-danger)]")} style={{ width: w(c) }}>
                      {ed ? <FieldInput col={c} value={v} members={members} initial={editing?.initial} onCommit={(nv) => { setCell(r, i, nv); if (c.type !== "multi_select") setEditing(null); }} onCancel={() => { setEditing(null); wrap.current?.focus(); }} />
                        : <CellView col={c} row={row} onToggle={(b) => setCell(r, i, b)} />}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
      {!shown.length && <p className="pointer-events-none absolute inset-x-0 top-20 text-center text-sm text-ink-2">{allRows.length ? "No rows match your search or filters." : canEdit ? "No rows yet. Use “Add row” or import an Excel file." : "No rows yet."}</p>}
      <p role="status" className="sr-only">{msg}</p>

      {menu && (
        <div data-menu role="menu" style={{ position: "fixed", left: menu.x, top: menu.y }} className="z-50 w-64 rounded-xl border border-border-soft bg-surface p-1.5 text-sm shadow-card">
          {menu.kind === "col" && mcol && (<>
            <button role="menuitem" className={mi} onClick={() => { actions.setSort({ key: mcol.key, dir: "asc" }); setMenu(null); }}><ArrowUp className="size-4" aria-hidden />Sort A → Z</button>
            <button role="menuitem" className={mi} onClick={() => { actions.setSort({ key: mcol.key, dir: "desc" }); setMenu(null); }}><ArrowDown className="size-4" aria-hidden />Sort Z → A</button>
            {sort?.key === mcol.key && <button role="menuitem" className={mi} onClick={() => { actions.setSort(null); setMenu(null); }}>Clear sort</button>}
            <div className="my-1 border-t border-divider" />
            <div className="space-y-1.5 px-2 py-1.5">
              <label className="block text-xs font-medium text-ink-2">Filter “{mcol.name}”
                <input aria-label={`Filter ${mcol.name}`} className="mt-1 h-8 w-full rounded-md border border-border-soft bg-surface-soft px-2 text-sm" placeholder="Contains…" value={filters[mcol.key]?.text ?? ""} onChange={(e) => actions.setFilter(mcol.key, { text: e.target.value, values: filters[mcol.key]?.values ?? [] })} /></label>
              {distinct(mcol.key).length > 0 && distinct(mcol.key).length <= 60 && (
                <div className="max-h-40 space-y-0.5 overflow-auto">{distinct(mcol.key).map((v) => (
                  <label key={v} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={filters[mcol.key]?.values.includes(v) ?? false} onChange={(e) => { const cur = filters[mcol.key] ?? { text: "", values: [] }; actions.setFilter(mcol.key, { ...cur, values: e.target.checked ? [...cur.values, v] : cur.values.filter((x) => x !== v) }); }} /><span className="truncate">{v}</span></label>))}</div>)}
              {filters[mcol.key] && <button className="text-xs font-semibold text-accent-ink underline" onClick={() => actions.setFilter(mcol.key, null)}>Clear filter</button>}
            </div>
            <div className="my-1 border-t border-divider" />
            {canEdit && <>
              <button role="menuitem" className={mi} onClick={() => { actions.openSettings(mcol.key); setMenu(null); }}><Settings2 className="size-4" aria-hidden />Column settings</button>
              <button role="menuitem" className={mi} onClick={() => { actions.addColumn(mcol.key); setMenu(null); }}><Plus className="size-4" aria-hidden />Add column after</button>
              <button role="menuitem" className={mi} onClick={() => { actions.patchColumn(mcol.key, { hidden: true }); setMenu(null); }}><EyeOff className="size-4" aria-hidden />Hide column</button>
              <button role="menuitem" className={clsx(mi, "text-danger")} onClick={() => { if (confirm(`Delete column “${mcol.name}” and its data?`)) actions.deleteColumn(mcol.key); setMenu(null); }}><Trash2 className="size-4" aria-hidden />Delete column</button></>}
          </>)}
          {menu.kind === "row" && canEdit && (<>
            <button role="menuitem" className={mi} onClick={() => { insert(menu.index, false); setMenu(null); }}>Insert row above</button>
            <button role="menuitem" className={mi} onClick={() => { insert(menu.index, true); setMenu(null); }}>Insert row below</button>
            <button role="menuitem" className={mi} onClick={() => { insert(menu.index, true, true); setMenu(null); }}>Duplicate row</button>
            <button role="menuitem" className={clsx(mi, "text-danger")} onClick={() => { delRows(r0, r1); setMenu(null); }}><Trash2 className="size-4" aria-hidden />Delete {r1 > r0 ? `${r1 - r0 + 1} rows` : "row"}</button></>)}
        </div>
      )}
    </div>
  );
}
const mi = "flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left hover:bg-accent-soft";
