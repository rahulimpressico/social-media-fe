import { useMutation } from "@tanstack/react-query";
import clsx from "clsx";
import { ImagePlus, Plus, Trash2, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button, ErrorNote, Field, Input, Modal, Select } from "../../components/ui";
import { api } from "../../services/api";
import { useBrands, useCompetitors } from "../brands/hooks";
import { useAssets, type Asset } from "../media/hooks";
import { MediaBrowser, Thumb } from "../media/MediaPage";
import { useCurrentWorkspace } from "../workspace/hooks";
import { cap, PLATFORMS, useMembers } from "./hooks";
import { RichText } from "./rich";

export type FieldDef = {
  key: string; label: string; half?: boolean; required?: boolean; placeholder?: string; hint?: string; max?: number;
  type: "text" | "url" | "textarea" | "rich" | "select" | "date" | "datetime" | "tags" | "list" | "platforms" | "brand" | "competitor" | "member" | "goals" | "urls" | "media" | "bool";
  options?: [string, string][]; richRows?: number; lowerTags?: boolean;
};
export type Form = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const area = "w-full rounded-xl border border-border-soft bg-surface-soft p-3.5 text-base focus:border-accent focus:bg-surface focus:outline-none focus:ring-[3px] focus:ring-accent/25 sm:text-sm";

export function TagsInput({ value, onChange, label, placeholder }: { value: string[]; onChange: (v: string[]) => void; label: string; placeholder?: string }) {
  const [text, setText] = useState("");
  const add = () => { const t = text.trim().replace(/,$/, "").trim(); if (t && !value.includes(t)) onChange([...value, t]); setText(""); };
  return (
    <div className="rounded-xl border border-border-soft bg-surface-soft p-2 focus-within:border-accent focus-within:ring-[3px] focus-within:ring-accent/25">
      <div className="flex flex-wrap gap-1.5">
        {value.map((t) => <span key={t} className="inline-flex items-center gap-1 rounded-full bg-accent-soft py-0.5 pl-3 text-sm font-medium text-accent-ink">{t}<button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter((x) => x !== t))} className="grid size-8 place-items-center rounded-full hover:bg-accent/20"><X className="size-3.5" aria-hidden /></button></span>)}
        <input aria-label={label} value={text} placeholder={value.length ? "" : placeholder ?? "Type and press Enter"} onChange={(e) => setText(e.target.value)} onBlur={add}
          onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(); } else if (e.key === "Backspace" && !text && value.length) onChange(value.slice(0, -1)); }}
          className="min-h-9 min-w-32 flex-1 bg-transparent px-2 text-base focus:outline-none sm:text-sm" />
      </div>
    </div>
  );
}

export function PlatformChips({ value, onChange, label }: { value: string[]; onChange: (v: string[]) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {PLATFORMS.map((p) => <button type="button" key={p} aria-pressed={value.includes(p)} onClick={() => onChange(value.includes(p) ? value.filter((x) => x !== p) : [...value, p])}
        className={clsx("min-h-11 rounded-xl px-3.5 text-sm font-medium", value.includes(p) ? "bg-accent-soft text-accent-ink ring-2 ring-accent" : "bg-surface-soft text-ink-2 hover:bg-accent-soft")}>{cap(p)}</button>)}
    </div>
  );
}

/** One image or screenshot: choose from the Media Library or upload straight from here. */
export function ImageField({ value, onChange, label = "Upload image" }: { value: string | null; onChange: (v: string | null) => void; label?: string }) {
  const { ws } = useCurrentWorkspace();
  const file = useRef<HTMLInputElement>(null);
  const [pick, setPick] = useState(false);
  const assets = useAssets(value ? [value] : []);
  const up = useMutation({ mutationFn: (f: File) => { const fd = new FormData(); fd.append("file", f); return api<Asset>(`/workspaces/${ws!.id}/media`, { method: "POST", body: fd }); }, onSuccess: (a) => onChange(a.id) });
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        {value && assets[value] && <div className="relative size-20 overflow-hidden rounded-xl bg-surface-soft"><Thumb a={assets[value]} className="size-full" /><button type="button" aria-label="Remove image" onClick={() => onChange(null)} className="absolute right-0.5 top-0.5 grid size-7 place-items-center rounded-full bg-surface/90"><X className="size-3.5" aria-hidden /></button></div>}
        <input ref={file} type="file" hidden accept="image/*" aria-label="Upload image file" onChange={(e) => { const f = e.target.files?.[0]; if (f) up.mutate(f); e.target.value = ""; }} />
        <Button type="button" variant="secondary" loading={up.isPending} onClick={() => file.current?.click()}><Upload className="size-4" aria-hidden />{label}</Button>
        <Button type="button" variant="secondary" onClick={() => setPick(true)}><ImagePlus className="size-4" aria-hidden />Media Library</Button>
      </div>
      <ErrorNote error={up.error} />
      {pick && <Modal wide title="Choose an image" onClose={() => setPick(false)}><MediaBrowser selected={value ? [value] : []} onToggle={(a) => { onChange(a.id); setPick(false); }} /></Modal>}
    </div>
  );
}

function Goals({ value, onChange }: { value: { metric: string; target: string }[]; onChange: (v: { metric: string; target: string }[]) => void }) {
  return (
    <div className="space-y-2">
      {value.map((g, i) => (
        <div key={i} className="flex gap-2">
          <Input aria-label={`KPI ${i + 1} metric`} placeholder="Metric, e.g. Followers" value={g.metric} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, metric: e.target.value } : x)))} />
          <Input aria-label={`KPI ${i + 1} target`} placeholder="Target, e.g. 10k" className="sm:w-40" value={g.target} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, target: e.target.value } : x)))} />
          <button type="button" aria-label={`Remove KPI ${i + 1}`} onClick={() => onChange(value.filter((_, j) => j !== i))} className="grid size-11 shrink-0 place-items-center text-ink-2 hover:text-danger"><Trash2 className="size-4" aria-hidden /></button>
        </div>))}
      <Button type="button" variant="secondary" onClick={() => onChange([...value, { metric: "", target: "" }])}><Plus className="size-4" aria-hidden />Add goal / KPI</Button>
    </div>
  );
}

export const toLocalInput = (iso: string | null) => { if (!iso) return ""; const d = new Date(iso); const p = (n: number) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`; };

export function FieldView({ def, form, set }: { def: FieldDef; form: Form; set: (k: string, v: unknown) => void }) {
  const brands = useBrands();
  const competitors = useCompetitors(def.type === "competitor" ? form.brand_id || undefined : undefined);
  const members = useMembers();
  const v = form[def.key];
  const text = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => set(def.key, e.target.value);
  let control: React.ReactNode;
  switch (def.type) {
    case "text": case "url": control = <Input type={def.type === "url" ? "text" : "text"} inputMode={def.type === "url" ? "url" : undefined} required={def.required} maxLength={def.max} placeholder={def.placeholder} value={v ?? ""} onChange={text} />; break;
    case "textarea": control = <textarea rows={3} maxLength={def.max} placeholder={def.placeholder} value={v ?? ""} onChange={text} className={area} />; break;
    case "rich": control = <RichText label={def.label} value={v ?? ""} onChange={(x) => set(def.key, x)} rows={def.richRows} maxLength={def.max} />; break;
    case "select": control = <Select value={v ?? ""} onChange={text}>{def.options!.map(([o, l]) => <option key={o} value={o}>{l}</option>)}</Select>; break;
    case "date": control = <Input type="date" value={v ?? ""} onChange={text} />; break;
    case "datetime": control = <Input type="datetime-local" value={v ?? ""} onChange={text} />; break;
    case "tags": control = <TagsInput label={def.label} value={v ?? []} onChange={(x) => set(def.key, x)} placeholder={def.placeholder} />; break;
    case "list": control = <TagsInput label={def.label} value={v ?? []} onChange={(x) => set(def.key, x)} placeholder={def.placeholder} />; break;
    case "platforms": return <fieldset className={def.half ? "" : "sm:col-span-2"}><legend className="mb-1.5 text-[13px] font-medium text-ink-label">{def.label}</legend><PlatformChips label={def.label} value={v ?? []} onChange={(x) => set(def.key, x)} /></fieldset>;
    case "brand": control = <Select value={v ?? ""} onChange={(e) => { set(def.key, e.target.value); set("competitor_id", ""); }}><option value="">No brand</option>{brands.data?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>; break;
    case "competitor": if (!form.brand_id) return null; control = <Select value={v ?? ""} onChange={text}><option value="">No competitor</option>{competitors.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>; break;
    case "member": control = <Select value={v ?? ""} onChange={text}><option value="">Unassigned</option>{members.data?.map((m) => <option key={m.user_id} value={m.user_id}>{m.full_name}</option>)}</Select>; break;
    case "goals": return <fieldset className="sm:col-span-2"><legend className="mb-1.5 text-[13px] font-medium text-ink-label">{def.label}</legend><Goals value={v ?? []} onChange={(x) => set(def.key, x)} /></fieldset>;
    case "urls": control = <textarea rows={3} placeholder="One link per line" aria-label={def.label} value={(v ?? []).join("\n")} onChange={(e) => set(def.key, e.target.value.split("\n"))} className={area} />; break;
    case "bool": return <div className={def.half ? "" : "sm:col-span-2"}><label className="flex min-h-11 items-center gap-3 text-sm"><input type="checkbox" className="size-5 accent-accent" checked={!!v} onChange={(e) => set(def.key, e.target.checked)} />{def.label}</label></div>;
    case "media": return <fieldset className="sm:col-span-2"><legend className="mb-1.5 text-[13px] font-medium text-ink-label">{def.label}</legend><ImageField value={v ?? null} onChange={(x) => set(def.key, x)} /></fieldset>;
  }
  const wide = !def.half;
  return <div className={wide ? "sm:col-span-2" : ""}>{["rich", "urls", "tags", "list"].includes(def.type) ? <div><span className="mb-1.5 block text-[13px] font-medium text-ink-label">{def.label}</span>{control}{def.hint && <p className="mt-1 text-xs text-ink-2">{def.hint}</p>}</div> : <Field label={def.label}>{control}</Field>}</div>;
}
