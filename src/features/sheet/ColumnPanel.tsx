import { Trash2, X } from "lucide-react";
import { useState } from "react";
import { Button, Field, Input, Select } from "../../components/ui";
import { COL_TYPES, TYPE_LABEL, type Col, type ColType } from "./data";

/** Side panel with every setting of one column. Applied explicitly with Save so half-typed validation never reaches the server. */
export function ColumnPanel({ col, onClose, onSave, onDelete }: { col: Col; onClose: () => void; onSave: (p: Partial<Col>) => void; onDelete: () => void }) {
  const [f, setF] = useState({ name: col.name, type: col.type as ColType, width: col.width, hidden: col.hidden, required: col.required, default_value: col.default_value, options: col.options.join("\n"),
    min: col.validation.min?.toString() ?? "", max: col.validation.max?.toString() ?? "", max_length: col.validation.max_length?.toString() ?? "", pattern: col.validation.pattern ?? "" });
  const choice = ["dropdown", "status", "multi_select"].includes(f.type);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const save = () => {
    const validation: Col["validation"] = {};
    if (f.type === "number") { if (f.min !== "") validation.min = Number(f.min); if (f.max !== "") validation.max = Number(f.max); }
    if (f.max_length) validation.max_length = Number(f.max_length);
    if (f.pattern) validation.pattern = f.pattern;
    onSave({ name: f.name.trim() || col.name, type: f.type, width: Number(f.width) || col.width, hidden: f.hidden, required: f.required, default_value: f.default_value, options: Array.from(new Set(f.options.split("\n").map((x) => x.trim()).filter(Boolean))), validation });
    onClose();
  };
  return (
    <aside aria-label="Column settings" className="fixed inset-y-0 right-0 z-40 w-full max-w-sm space-y-4 overflow-y-auto border-l border-border-soft bg-surface p-5 shadow-card">
      <div className="flex items-center justify-between"><h2 className="font-display text-lg font-bold">Column settings</h2><button type="button" aria-label="Close column settings" onClick={onClose} className="grid size-9 place-items-center rounded-lg hover:bg-accent-soft"><X className="size-5" aria-hidden /></button></div>
      <Field label="Header name"><Input value={f.name} maxLength={200} onChange={(e) => set("name", e.target.value)} /></Field>
      <Field label="Column type"><Select value={f.type} onChange={(e) => set("type", e.target.value as ColType)}>{COL_TYPES.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}</Select></Field>
      {f.type !== col.type && <p className="rounded-xl bg-surface-soft p-2.5 text-xs text-ink-2">Existing values are kept. Any that don’t fit the new type are flagged in red, never deleted.</p>}
      {choice && <Field label="Options (one per line)"><textarea aria-label="Options" rows={6} value={f.options} onChange={(e) => set("options", e.target.value)} className="w-full rounded-xl border border-border-soft bg-surface-soft p-3 text-sm focus:border-accent focus:outline-none" /></Field>}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Width (px)"><Input type="number" min={40} max={900} value={f.width} onChange={(e) => set("width", Number(e.target.value))} /></Field>
        <Field label="Default value"><Input value={f.default_value} maxLength={1000} onChange={(e) => set("default_value", e.target.value)} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.required} onChange={(e) => set("required", e.target.checked)} />Required (can’t be cleared once filled)</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.hidden} onChange={(e) => set("hidden", e.target.checked)} />Hidden (data stays and is still exported)</label>
      <section aria-label="Validation" className="space-y-3 rounded-2xl bg-surface-soft p-3"><h3 className="text-xs font-semibold uppercase tracking-wide text-ink-2">Validation</h3>
        {f.type === "number" && <div className="grid grid-cols-2 gap-3"><Field label="Minimum"><Input type="number" value={f.min} onChange={(e) => set("min", e.target.value)} /></Field><Field label="Maximum"><Input type="number" value={f.max} onChange={(e) => set("max", e.target.value)} /></Field></div>}
        {!["number", "checkbox", "date", "time"].includes(f.type) && <Field label="Maximum length"><Input type="number" min={1} value={f.max_length} onChange={(e) => set("max_length", e.target.value)} /></Field>}
        {!["number", "checkbox", "date", "time", "dropdown", "status", "multi_select"].includes(f.type) && <Field label="Must match pattern (regex)"><Input value={f.pattern} placeholder="e.g. ^#\w+" onChange={(e) => set("pattern", e.target.value)} /></Field>}
        {["checkbox", "date", "time"].includes(f.type) && <p className="text-xs text-ink-2">Format is checked automatically.</p>}
      </section>
      <div className="flex justify-between gap-2"><Button variant="danger" onClick={() => confirm(`Delete column “${col.name}” and all its data?`) && onDelete()}><Trash2 className="size-4" aria-hidden />Delete</Button><Button onClick={save}>Save column</Button></div>
    </aside>
  );
}
