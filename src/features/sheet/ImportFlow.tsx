import { useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, FileSpreadsheet } from "lucide-react";
import { useState } from "react";
import { Button, ErrorNote, Input, Modal, Select, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { useCurrentWorkspace } from "../workspace/hooks";
import { COL_TYPES, TYPE_LABEL, type ColType, type Tab } from "./data";

type Suggest = { action: "map" | "new"; key?: string | null };
type ACol = { index: number; name: string; type: ColType; options: string[]; id_col: boolean; suggest: Suggest };
type Analysis = { name: string; header_row: number; row_count: number; columns: ACol[]; sample: (string | number | boolean | null)[][]; preamble: string[][]; notes: string[]; suggested_target: string | null };
type Preview = { filename: string; sheets: Analysis[]; worksheets: Tab[] };
type MapCol = { index: number; name: string; type: ColType; action: "new" | "map" | "skip"; key?: string | null; id_col: boolean };
type SheetCfg = { name: string; include: boolean; header_row: number; target: string; new_name: string; keep_blank_rows: boolean; match: "append" | "sync"; delete_missing: boolean; columns: MapCol[] };
type Warn = Record<string, { count: number; samples: { row: number; column?: string; value: string; problem?: string }[] }>;
type Plan = { name: string; target_name: string; diff: { new: number; modified: number; deleted: number; unchanged: number }; warnings: Warn; has_ids: boolean; new_columns: string[]; modified: { row_id: string; changes: { column: string; old: unknown; new: unknown }[] }[]; needs_confirmation: boolean };
const WARN_LABEL: Record<string, string> = { invalid_date: "Invalid dates", invalid_url: "Invalid URLs", missing_required: "Missing required values", duplicate: "Duplicate rows", invalid_value: "Values that don't fit their column", unsupported: "Unsupported content" };
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

function toCfg(a: Analysis, ws: Tab[], target?: string | null): SheetCfg {
  const tab = ws.find((w) => w.id === (target ?? a.suggested_target));
  const by = new Map((tab?.columns ?? []).map((c) => [norm(c.name), c.key]));
  return { name: a.name, include: true, header_row: a.header_row, target: tab?.id ?? "new", new_name: a.name, keep_blank_rows: true, match: tab ? "sync" : "append", delete_missing: false,
    columns: a.columns.map((c) => { const key = tab ? by.get(norm(c.name)) : undefined; return { index: c.index, name: c.name, type: c.type, id_col: c.id_col, action: c.id_col ? "map" : key ? "map" : "new", key: key ?? null }; }) };
}

export function ImportFlow({ calId, worksheets, onClose }: { calId: string; worksheets: Tab[]; onClose: () => void }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const base = `/workspaces/${ws!.id}/calendars/${calId}/sheet-import`;
  const [file, setFile] = useState<File | null>(null);
  const [pv, setPv] = useState<Preview | null>(null);
  const [cfg, setCfg] = useState<SheetCfg[]>([]);
  const [plan, setPlan] = useState<Plan[] | null>(null);
  const [done, setDone] = useState<{ worksheet: string; added: number; updated: number; deleted: number; warnings: Record<string, number> }[] | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const form = (f: File, extra: Record<string, string>) => { const fd = new FormData(); fd.append("file", f); for (const [k, v] of Object.entries(extra)) fd.append(k, v); return fd; };
  const guard = async (fn: () => Promise<void>) => { setBusy(true); setErr(null); try { await fn(); } catch (e) { setErr(e); } finally { setBusy(false); } };
  const server = () => JSON.stringify({ confirm, sheets: cfg.filter((s) => s.include).map((s) => ({ ...s, columns: s.columns.map((c) => ({ ...c, key: c.action === "map" ? c.key : undefined })) })) });

  const upload = (f: File) => guard(async () => {
    setFile(f);
    const p = await api<Preview>(`${base}/preview`, { method: "POST", body: form(f, {}) });
    setPv(p); setCfg(p.sheets.map((a) => toCfg(a, p.worksheets)));
  });
  const reanalyse = (i: number, row: number) => guard(async () => {
    const p = await api<Preview>(`${base}/preview`, { method: "POST", body: form(file!, { header_rows: JSON.stringify({ [cfg[i].name]: row }) }) });
    const a = p.sheets.find((s) => s.name === cfg[i].name)!;
    setPv({ ...pv!, sheets: pv!.sheets.map((s) => (s.name === a.name ? a : s)) });
    setCfg(cfg.map((c, j) => (j === i ? { ...toCfg(a, p.worksheets, c.target === "new" ? "none" : c.target), include: c.include, new_name: c.new_name, match: c.match, keep_blank_rows: c.keep_blank_rows } : c)));
  });
  const setSheet = (i: number, p: Partial<SheetCfg>) => setCfg(cfg.map((c, j) => (j === i ? { ...c, ...p } : c)));
  const setCol = (i: number, k: number, p: Partial<MapCol>) => setSheet(i, { columns: cfg[i].columns.map((c, j) => (j === k ? { ...c, ...p } : c)) });
  const swap = (i: number, k: number, d: number) => { const cs = [...cfg[i].columns]; [cs[k], cs[k + d]] = [cs[k + d], cs[k]]; setSheet(i, { columns: cs }); };
  const retarget = (i: number, target: string) => { const a = pv!.sheets.find((s) => s.name === cfg[i].name)!; setCfg(cfg.map((c, j) => (j === i ? { ...toCfg(a, pv!.worksheets, target === "new" ? "none" : target), include: c.include, header_row: c.header_row, new_name: c.new_name } : c))); };
  const review = () => guard(async () => { const r = await api<{ sheets: Plan[] }>(`${base}/plan`, { method: "POST", body: form(file!, { config: server() }) }); setPlan(r.sheets); setConfirm(false); });
  const commit = () => guard(async () => {
    const r = await api<{ imported: NonNullable<typeof done> }>(base, { method: "POST", body: form(file!, { config: server() }) });
    setDone(r.imported);
    qc.invalidateQueries({ queryKey: ["sheet"] }); qc.invalidateQueries({ queryKey: ["sheet-rows"] }); qc.invalidateQueries({ queryKey: ["calendars"] });
  });
  const needConfirm = !!plan?.some((p, i) => p.needs_confirmation || (cfg.filter((s) => s.include)[i]?.delete_missing && p.diff.deleted > 0));
  const sheetName = (id: string) => worksheets.find((w) => w.id === id)?.name ?? "";

  return (
    <Modal title="Import Excel" onClose={onClose} wide>
      <div className="space-y-4">
        <ErrorNote error={err} />
        {done ? (<>
          <p className="rounded-2xl bg-success-bg p-3 text-sm text-success">Import finished. Everything is saved and visible in the spreadsheet.</p>
          <ul className="space-y-1 text-sm">{done.map((d) => <li key={d.worksheet}><strong>{d.worksheet}</strong>: {d.added} added, {d.updated} updated, {d.deleted} deleted{Object.keys(d.warnings).length > 0 && <span className="text-ink-2"> · warnings: {Object.entries(d.warnings).map(([k, n]) => `${WARN_LABEL[k] ?? k} ${n}`).join(", ")}</span>}</li>)}</ul>
          <div className="text-right"><Button onClick={onClose}>Close</Button></div>
        </>) : !pv ? (
          <label className="grid cursor-pointer place-items-center gap-2 rounded-2xl border-2 border-dashed border-border-soft bg-surface-soft p-10 text-center text-sm">
            {busy ? <Spinner /> : <FileSpreadsheet className="size-[18px] text-accent-ink" aria-hidden />}
            <span className="font-semibold">Choose an Excel file (.xlsx or .xls)</span><span className="text-ink-2">All worksheets are read; you choose what to import. Nothing is saved until you confirm.</span>
            <input type="file" aria-label="Excel file" accept=".xlsx,.xls,.xlsm" className="sr-only" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
          </label>
        ) : !plan ? (<>
          <p className="text-sm text-ink-2"><strong>{pv.filename}</strong>: choose worksheets and map their columns. Blank cells stay blank; rows are never merged or filled in.</p>
          {cfg.map((s, i) => { const a = pv.sheets[i], tab = pv.worksheets.find((w) => w.id === s.target); return (
            <section key={s.name} className="space-y-3 rounded-2xl border border-border-soft p-4" aria-label={`Worksheet ${s.name}`}>
              <div className="flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={s.include} onChange={(e) => setSheet(i, { include: e.target.checked })} />{s.name}</label><span className="text-xs text-ink-2">{a.row_count} rows · {a.columns.length} columns</span></div>
              {a.notes.map((n) => <p key={n} className="text-xs text-warn">{n}</p>)}
              {s.include && (<>
                <div className="grid gap-3 sm:grid-cols-4">
                  <label className="block space-y-1 text-xs font-medium text-ink-2">Header row<Input type="number" min={1} value={s.header_row} onChange={(e) => setSheet(i, { header_row: Number(e.target.value) })} onBlur={() => s.header_row !== a.header_row && reanalyse(i, s.header_row)} /></label>
                  <label className="block space-y-1 text-xs font-medium text-ink-2">Import into<Select aria-label={`Target for ${s.name}`} value={s.target} onChange={(e) => retarget(i, e.target.value)}><option value="new">New worksheet</option>{pv.worksheets.map((w) => <option key={w.id} value={w.id}>Existing: {w.name}</option>)}</Select></label>
                  {s.target === "new" ? <label className="block space-y-1 text-xs font-medium text-ink-2 sm:col-span-2">Worksheet name<Input value={s.new_name} maxLength={120} onChange={(e) => setSheet(i, { new_name: e.target.value })} /></label> : (
                    <label className="block space-y-1 text-xs font-medium text-ink-2 sm:col-span-2">If rows already exist<Select value={s.match} onChange={(e) => setSheet(i, { match: e.target.value as "append" | "sync" })}><option value="sync">Compare using _ID (new / changed / removed)</option><option value="append">Add everything as new rows</option></Select></label>)}
                </div>
                <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={s.keep_blank_rows} onChange={(e) => setSheet(i, { keep_blank_rows: e.target.checked })} />Keep blank separator rows (preserves the sheet’s row structure)</label>
                <div className="overflow-x-auto"><table className="w-full min-w-[40rem] text-sm"><caption className="sr-only">Column mapping for {s.name}</caption>
                  <thead><tr className="text-left text-xs text-ink-2"><th className="w-16 py-1">Order</th><th>Excel column</th><th>Example</th><th>Import as</th><th>Name</th><th>Type</th></tr></thead>
                  <tbody>{s.columns.map((c, k) => { const ex = a.sample.map((r) => r[c.index]).find((v) => v !== null && v !== undefined && v !== ""); return c.id_col ? (
                    <tr key={c.index} className="border-t border-divider"><td /><td className="py-1.5 font-mono text-xs">{c.name}</td><td colSpan={4} className="text-xs text-ink-2">Row ID from a previous export, used to match rows. Not imported as data.</td></tr>
                  ) : (
                    <tr key={c.index} className="border-t border-divider align-middle">
                      <td className="py-1"><span className="flex"><button type="button" aria-label={`Move ${c.name} up`} disabled={k === 0} onClick={() => swap(i, k, -1)} className="rounded p-1 hover:bg-accent-soft disabled:opacity-30"><ArrowUp className="size-3.5" aria-hidden /></button><button type="button" aria-label={`Move ${c.name} down`} disabled={k === s.columns.length - 1} onClick={() => swap(i, k, 1)} className="rounded p-1 hover:bg-accent-soft disabled:opacity-30"><ArrowDown className="size-3.5" aria-hidden /></button></span></td>
                      <td className="pr-2 font-medium">{a.columns.find((x) => x.index === c.index)?.name}</td><td className="max-w-40 truncate pr-2 text-xs text-ink-2">{ex === undefined ? "" : String(ex)}</td>
                      <td className="pr-2"><Select compact aria-label={`Import ${c.name} as`} value={c.action === "map" ? `map:${c.key}` : c.action} onChange={(e) => { const v = e.target.value; setCol(i, k, v.startsWith("map:") ? { action: "map", key: v.slice(4) } : { action: v as "new" | "skip", key: null }); }}>
                        <option value="new">New column</option><option value="skip">Skip</option>{tab?.columns.map((t) => <option key={t.key} value={`map:${t.key}`}>Map to: {t.name}</option>)}</Select></td>
                      <td className="pr-2">{c.action === "map" && <span className="text-xs text-ink-2">{tab?.columns.find((t) => t.key === c.key)?.name}</span>}{c.action === "new" && <Input aria-label={`Name for ${c.name}`} className="h-9!" value={c.name} maxLength={200} onChange={(e) => setCol(i, k, { name: e.target.value })} />}</td>
                      <td>{c.action === "map" && <span className="text-xs text-ink-2">{TYPE_LABEL[tab?.columns.find((t) => t.key === c.key)?.type ?? "text"]}</span>}{c.action === "new" && <Select compact aria-label={`Type for ${c.name}`} value={c.type} onChange={(e) => setCol(i, k, { type: e.target.value as ColType })}>{COL_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</Select>}</td>
                    </tr>); })}</tbody></table></div>
                <div className="flex flex-wrap items-center gap-2"><Button variant="ghost" onClick={() => setSheet(i, { columns: s.columns.map((c) => (c.id_col ? c : { ...c, action: "new", key: null, name: a.columns.find((x) => x.index === c.index)?.name ?? c.name })) })}>Import every column as-is</Button>
                  {tab && <span className="text-xs text-ink-2">Importing into “{sheetName(tab.id)}”: unmatched columns become new columns.</span>}</div>
                <details className="text-xs"><summary className="cursor-pointer font-semibold text-accent-ink">Excel preview (first {a.sample.length} rows)</summary>
                  <div className="mt-2 overflow-x-auto"><table className="min-w-full border-collapse"><thead><tr>{a.columns.map((c) => <th key={c.index} className="border border-border-soft bg-surface-soft px-2 py-1 text-left">{c.name}</th>)}</tr></thead>
                    <tbody>{a.sample.map((r, n) => <tr key={n}>{a.columns.map((c) => <td key={c.index} className="max-w-48 truncate border border-border-soft px-2 py-1">{r[c.index] === null || r[c.index] === undefined ? "" : String(r[c.index])}</td>)}</tr>)}</tbody></table></div></details>
              </>)}
            </section>); })}
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={busy} disabled={!cfg.some((s) => s.include)} onClick={review}>Validate &amp; review</Button></div>
        </>) : (<>
          <p className="text-sm text-ink-2">Review before anything is saved. Problem values are kept exactly as they are in your file and just flagged.</p>
          {plan.map((p) => (
            <section key={p.name} className="space-y-3 rounded-2xl border border-border-soft p-4" aria-label={`Review ${p.name}`}>
              <h3 className="font-semibold">{p.name} <span className="font-normal text-ink-2">→ {p.target_name}</span></h3>
              <dl className="grid grid-cols-2 gap-2 text-center sm:grid-cols-4">{(["new", "modified", "deleted", "unchanged"] as const).map((k) => <div key={k} className="rounded-xl bg-surface-soft p-2"><dd className="text-xl font-bold tabular-nums">{p.diff[k]}</dd><dt className="text-xs capitalize text-ink-2">{k === "new" ? "New rows" : k === "deleted" ? "Not in file" : `${k} rows`}</dt></div>)}</dl>
              {p.new_columns.length > 0 && <p className="text-xs text-ink-2">New columns: {p.new_columns.join(", ")}</p>}
              {Object.entries(p.warnings).length === 0 ? <p className="text-sm text-success">No problems found.</p> : Object.entries(p.warnings).map(([k, w]) => (
                <details key={k} className="rounded-xl bg-surface-soft p-2.5 text-sm"><summary className="cursor-pointer font-medium text-warn">{WARN_LABEL[k] ?? k}: {w.count}</summary>
                  <ul className="mt-1 space-y-0.5 text-xs">{w.samples.map((x, n) => <li key={n}>{x.row ? `Row ${x.row}` : ""}{x.column ? ` · ${x.column}` : ""} {x.value && <code>“{x.value}”</code>} {x.problem}</li>)}{w.count > w.samples.length && <li className="text-ink-2">…and {w.count - w.samples.length} more</li>}</ul></details>))}
              {p.modified.length > 0 && <details open className="text-sm"><summary className="cursor-pointer font-medium">Changed rows ({p.diff.modified})</summary>
                <ul className="mt-1 space-y-1 text-xs">{p.modified.map((m) => <li key={m.row_id} className="rounded-lg bg-surface-soft p-2">{m.changes.map((c) => <div key={c.column}><strong>{c.column}:</strong> <del className="text-ink-2">{String(c.old ?? "empty")}</del> → <ins className="no-underline">{String(c.new ?? "empty")}</ins></div>)}</li>)}</ul></details>}
              {p.diff.deleted > 0 && (() => { const s = cfg.find((c) => c.name === p.name)!; return <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={s.delete_missing} onChange={(e) => setCfg(cfg.map((c) => (c.name === p.name ? { ...c, delete_missing: e.target.checked } : c)))} className="mt-0.5" /><span>Also delete the {p.diff.deleted} existing rows that are not in this file. Left unticked, they are kept.</span></label>; })()}
            </section>))}
          {needConfirm && <label className="flex items-start gap-2 rounded-xl bg-surface-soft p-3 text-sm"><input type="checkbox" checked={confirm} onChange={(e) => setConfirm(e.target.checked)} className="mt-0.5" /><span><strong>I confirm</strong> this import changes existing rows in this calendar.</span></label>}
          <div className="flex justify-between gap-2"><Button variant="ghost" onClick={() => setPlan(null)}>Back to mapping</Button><Button loading={busy} disabled={needConfirm && !confirm} onClick={commit}>Import</Button></div>
        </>)}
      </div>
    </Modal>
  );
}
