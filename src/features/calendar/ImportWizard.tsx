import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useRef, useState } from "react";
import { Button, ErrorNote, Field, Input, Modal, Select } from "../../components/ui";
import { api } from "../../services/api";
import { useCurrentWorkspace } from "../workspace/hooks";
import { LABEL } from "./hooks";

type Headers = { sheets: string[]; sheet: string; header_row: number; headers: string[]; mapping: Record<string, number | null>; fields: { key: string; label: string }[]; row_count: number; sample: string[][] };
type Preview = { committed: boolean; counts: { ok: number; error: number; duplicate: number }; total: number; rows: { row: number; status: "ok" | "error" | "duplicate"; errors: string[]; record: { planned_date?: string; platforms?: string[]; hook?: string; description?: string } | null }[] };
const REQUIRED = ["date", "platforms"];

/** Convenience path only: pick a file, map its columns to our fields, preview every row, then save the valid ones. */
export function ImportWizard({ calendarId, onClose }: { calendarId: string; onClose: () => void }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [h, setH] = useState<Headers | null>(null);
  const [mapping, setMapping] = useState<Record<string, number | null>>({});
  const [preview, setPreview] = useState<Preview | null>(null);
  const base = `/workspaces/${ws!.id}/calendars/${calendarId}/import`;
  const form = (f: File, extra: Record<string, string>) => { const fd = new FormData(); fd.append("file", f); Object.entries(extra).forEach(([k, v]) => fd.append(k, v)); return fd; };

  const readHeaders = useMutation({
    mutationFn: (v: { f: File; sheet?: string; header_row?: number }) => api<Headers>(`${base}/headers`, { method: "POST", body: form(v.f, { ...(v.sheet ? { sheet: v.sheet } : {}), ...(v.header_row ? { header_row: String(v.header_row) } : {}) }) }),
    onSuccess: (r, v) => { setFile(v.f); setH(r); setMapping(r.mapping); setPreview(null); },
  });
  const run = useMutation({
    mutationFn: (commit: boolean) => api<Preview>(base, { method: "POST", body: form(file!, { mapping: JSON.stringify(mapping), sheet: h!.sheet, header_row: String(h!.header_row), commit: String(commit) }) }),
    onSuccess: (r) => { setPreview(r); if (r.committed) { qc.invalidateQueries({ queryKey: ["entries"] }); qc.invalidateQueries({ queryKey: ["calendars"] }); } },
  });
  const ready = REQUIRED.every((k) => mapping[k] != null);
  const step = preview?.committed ? 4 : preview ? 3 : h ? 2 : 1;

  return (
    <Modal wide title="Import from Excel" onClose={onClose}>
      <ol className="mb-4 flex gap-2 text-xs font-medium text-ink-2" aria-label="Steps">{["Choose file", "Map columns", "Preview", "Done"].map((s, i) => <li key={s} aria-current={step === i + 1 ? "step" : undefined} className={clsx("rounded-full px-3 py-1", step === i + 1 ? "bg-accent-soft text-accent-ink" : "bg-surface-soft")}>{i + 1}. {s}</li>)}</ol>
      <input ref={input} type="file" accept=".xlsx" hidden aria-label="Excel file" onChange={(e) => { const f = e.target.files?.[0]; if (f) readHeaders.mutate({ f }); e.target.value = ""; }} />
      <ErrorNote error={readHeaders.error ?? run.error} />

      {step === 1 && (
        <div className="grid place-items-center gap-3 rounded-2xl bg-surface-soft p-10 text-center">
          <p className="text-sm text-ink-2">Use any .xlsx content calendar. You'll match its columns to ours in the next step. Nothing is saved until you confirm.</p>
          <Button loading={readHeaders.isPending} onClick={() => input.current?.click()}>Choose .xlsx file</Button>
        </div>
      )}

      {step === 2 && h && (
        <div className="space-y-4">
          <p className="text-sm text-ink-2"><strong>{file?.name}</strong> · {h.row_count} rows found. Match your columns to the app's fields (Date and Platform are required).</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {h.sheets.length > 1 && <Field label="Sheet"><Select value={h.sheet} onChange={(e) => readHeaders.mutate({ f: file!, sheet: e.target.value })}>{h.sheets.map((s) => <option key={s}>{s}</option>)}</Select></Field>}
            <Field label="Header row"><Input type="number" min={1} value={h.header_row} onChange={(e) => e.target.value && readHeaders.mutate({ f: file!, sheet: h.sheet, header_row: Number(e.target.value) })} /></Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {h.fields.map((f) => (
              <Field key={f.key} label={`${f.label}${REQUIRED.includes(f.key) ? " *" : ""}`}>
                <Select value={mapping[f.key] ?? ""} onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value === "" ? null : Number(e.target.value) })}>
                  <option value="">Don't import</option>{h.headers.map((c, i) => <option key={i} value={i}>{c || `Column ${i + 1}`}</option>)}
                </Select>
              </Field>
            ))}
          </div>
          {h.sample.length > 0 && <div className="overflow-x-auto rounded-2xl bg-surface-soft p-2"><table className="w-full min-w-max text-xs"><thead><tr>{h.headers.map((c, i) => <th key={i} className="px-2 py-1 text-left font-semibold">{c}</th>)}</tr></thead><tbody>{h.sample.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j} className="max-w-40 truncate px-2 py-1 text-ink-2">{c}</td>)}</tr>)}</tbody></table></div>}
          <div className="flex justify-between"><Button variant="secondary" onClick={() => { setH(null); setFile(null); }}>Back</Button><Button disabled={!ready} loading={run.isPending} onClick={() => run.mutate(false)}>Preview</Button></div>
        </div>
      )}

      {step >= 3 && preview && (
        <div className="space-y-4">
          <p role="status" className="text-sm">{preview.committed ? <strong className="text-success">Imported {preview.counts.ok} post{preview.counts.ok === 1 ? "" : "s"}.</strong> : <>Ready to import <strong>{preview.counts.ok}</strong> post{preview.counts.ok === 1 ? "" : "s"}.</>}{" "}
            <span className="text-ink-2">{preview.counts.duplicate} duplicate{preview.counts.duplicate === 1 ? "" : "s"} skipped · {preview.counts.error} invalid row{preview.counts.error === 1 ? "" : "s"} skipped.</span></p>
          <div className="max-h-80 overflow-auto rounded-2xl bg-surface-soft p-2">
            <table className="w-full min-w-[34rem] text-sm"><caption className="sr-only">Import preview</caption>
              <thead><tr className="text-left text-xs text-ink-2"><th scope="col" className="px-2 py-1">Row</th><th scope="col" className="px-2 py-1">Result</th><th scope="col" className="px-2 py-1">Date</th><th scope="col" className="px-2 py-1">Platforms</th><th scope="col" className="px-2 py-1">Hook / description</th></tr></thead>
              <tbody>{preview.rows.map((r) => (
                <tr key={r.row} className="align-top">
                  <td className="px-2 py-1 tabular-nums">{r.row}</td>
                  <td className={clsx("px-2 py-1 font-medium", r.status === "ok" ? "text-success" : r.status === "error" ? "text-danger" : "text-ink-2")}>{r.status === "ok" ? (preview.committed ? "Added" : "OK") : LABEL(r.status)}{r.errors.length > 0 && <span className="block text-xs font-normal">{r.errors.join("; ")}</span>}</td>
                  <td className="px-2 py-1">{r.record?.planned_date ?? "—"}</td><td className="px-2 py-1">{r.record?.platforms?.map(LABEL).join(", ") ?? "—"}</td>
                  <td className="max-w-56 truncate px-2 py-1">{r.record?.hook || r.record?.description || "—"}</td>
                </tr>))}</tbody></table>
            {preview.total > preview.rows.length && <p className="p-2 text-xs text-ink-2">Showing the first {preview.rows.length} of {preview.total} rows.</p>}
          </div>
          <div className="flex justify-between">
            {preview.committed ? <span /> : <Button variant="secondary" onClick={() => setPreview(null)}>Back to mapping</Button>}
            {preview.committed ? <Button onClick={onClose}>Close</Button> : <Button disabled={!preview.counts.ok} loading={run.isPending} onClick={() => run.mutate(true)}>Import {preview.counts.ok} post{preview.counts.ok === 1 ? "" : "s"}</Button>}
          </div>
        </div>
      )}
    </Modal>
  );
}
