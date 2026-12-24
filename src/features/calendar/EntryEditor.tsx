import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Copy, ImagePlus, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { Button, ErrorNote, Field, Input, Modal, Select } from "../../components/ui";
import { api } from "../../services/api";
import { MediaBrowser, Thumb } from "../media/MediaPage";
import { useAssets } from "../media/hooks";
import { Discussion } from "../collab/Discussion";
import { LinkedRecords } from "../modules/links";
import { useCurrentWorkspace } from "../workspace/hooks";
import { LABEL, PLATFORMS, POST_TYPES, STATUSES, type Entry, type EntryDraft, type Platform } from "./hooks";

export const blank = (date: string): EntryDraft => ({ planned_date: date, post_type: "image", platforms: ["instagram"], platform_times: {}, hook: "", description: "", caption: "", hashtags: "", objective: "", creative_direction: "", media_ids: [], tasks: [], status: "draft" });
const area = "w-full rounded-xl border border-border-soft bg-surface-soft p-3.5 text-base focus:border-accent focus:bg-surface focus:outline-none focus:ring-[3px] focus:ring-accent/25 sm:text-sm";

export function EntryEditor({ calendarId, entry, date, canEdit, onClose }: { calendarId: string; entry?: Entry; date: string; canEdit: boolean; onClose: () => void }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const [f, setF] = useState<EntryDraft>(entry ? { ...entry } : blank(date));
  const [newTask, setNewTask] = useState("");
  const [picker, setPicker] = useState(false);
  const assets = useAssets(f.media_ids);
  const base = `/workspaces/${ws!.id}`;
  const done = () => { qc.invalidateQueries({ queryKey: ["entries"] }); qc.invalidateQueries({ queryKey: ["calendars"] }); onClose(); };
  const body = () => ({ ...f, tasks: f.tasks.map((t) => ({ ...t })) });
  const save = useMutation({ mutationFn: () => (entry ? api(`${base}/entries/${entry.id}`, { method: "PATCH", json: body() }) : api(`${base}/calendars/${calendarId}/entries`, { method: "POST", json: body() })), onSuccess: done });
  const del = useMutation({ mutationFn: () => api(`${base}/entries/${entry!.id}`, { method: "DELETE" }), onSuccess: done });
  const dup = useMutation({ mutationFn: () => api(`${base}/entries/${entry!.id}/duplicate`, { method: "POST" }), onSuccess: done });
  const set = <K extends keyof EntryDraft>(k: K, v: EntryDraft[K]) => setF((s) => ({ ...s, [k]: v }));
  const text = (k: keyof EntryDraft) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => set(k, e.target.value as never);
  const togglePlatform = (p: Platform) => setF((s) => {
    const on = s.platforms.includes(p);
    const platforms = on ? s.platforms.filter((x) => x !== p) : [...s.platforms, p];
    const times = { ...s.platform_times };
    if (on) delete times[p];
    return { ...s, platforms, platform_times: times };
  });
  const setTime = (p: string, v: string) => setF((s) => { const t = { ...s.platform_times }; if (v) t[p] = v; else delete t[p]; return { ...s, platform_times: t }; });
  const addTask = () => { const t = newTask.trim(); if (t) { set("tasks", [...f.tasks, { title: t, done: false }]); setNewTask(""); } };
  const busy = save.isPending || del.isPending || dup.isPending;

  return (<>
    <Modal wide title={entry ? `${entry.post_code} · ${canEdit ? "Edit post" : "Post"}` : "New post"} onClose={() => { if (!picker) onClose(); }}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <fieldset disabled={!canEdit} className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Date"><Input type="date" required value={f.planned_date} onChange={text("planned_date")} /></Field>
            <Field label="Post type"><Select value={f.post_type} onChange={text("post_type")}>{POST_TYPES.map((x) => <option key={x} value={x}>{LABEL(x)}</option>)}</Select></Field>
            <Field label="Progress"><Select value={f.status} onChange={text("status")}>{STATUSES.map((x) => <option key={x} value={x}>{LABEL(x)}</option>)}</Select></Field>
          </div>

          <fieldset>
            <legend className="mb-1.5 text-[13px] font-medium text-ink-label">Platforms and publishing time</legend>
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map((p) => (
                <button type="button" key={p} aria-pressed={f.platforms.includes(p)} onClick={() => togglePlatform(p)}
                  className={`min-h-11 rounded-xl px-3.5 text-sm font-medium ${f.platforms.includes(p) ? "bg-accent-soft text-accent-ink ring-2 ring-accent" : "bg-surface-soft text-ink-2 hover:bg-accent-soft"}`}>{LABEL(p)}</button>
              ))}
            </div>
            {f.platforms.length > 0 && (
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {f.platforms.map((p) => <label key={p} className="flex items-center gap-3 rounded-xl bg-surface-soft px-3 py-1.5 text-sm"><span className="w-24 shrink-0 font-medium">{LABEL(p)}</span><Input type="time" aria-label={`${LABEL(p)} publishing time`} value={f.platform_times[p] ?? ""} onChange={(e) => setTime(p, e.target.value)} /></label>)}
              </div>
            )}
          </fieldset>

          <Field label="Opening line / Hook"><Input maxLength={300} value={f.hook} onChange={text("hook")} autoFocus={!entry} /></Field>
          <Field label="Content description (what to say or show)"><textarea rows={3} maxLength={4000} value={f.description} onChange={text("description")} className={area} /></Field>
          <Field label="Caption / CTA"><textarea rows={3} maxLength={4000} value={f.caption} onChange={text("caption")} className={area} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Hashtags"><Input maxLength={1000} value={f.hashtags} onChange={text("hashtags")} placeholder="#brand #launch" /></Field>
            <Field label="Purpose / Objective"><Input maxLength={500} value={f.objective} onChange={text("objective")} placeholder="Awareness, leads, engagement…" /></Field>
          </div>
          <Field label="Creative direction"><textarea rows={2} maxLength={4000} value={f.creative_direction} onChange={text("creative_direction")} className={area} /></Field>

          <div>
            <p className="mb-1.5 text-[13px] font-medium text-ink-label">Media attachments</p>
            <div className="flex flex-wrap gap-2">
              {f.media_ids.map((id) => (
                <div key={id} className="relative size-16 overflow-hidden rounded-xl bg-surface-soft">
                  {assets[id] ? <Thumb a={assets[id]} className="size-full" /> : <span className="grid size-full place-items-center text-xs text-ink-2">…</span>}
                  {canEdit && <button type="button" aria-label="Remove media" onClick={() => set("media_ids", f.media_ids.filter((x) => x !== id))} className="absolute right-0.5 top-0.5 grid size-6 place-items-center rounded-full bg-surface/90 text-ink"><X className="size-3.5" aria-hidden /></button>}
                </div>
              ))}
              {canEdit && <button type="button" onClick={() => setPicker(true)} className="grid min-h-16 min-w-16 place-items-center rounded-xl border-2 border-dashed border-border-soft px-3 text-xs text-ink-2 hover:border-accent"><span className="grid place-items-center gap-1"><ImagePlus className="size-[18px]" aria-hidden />Add media</span></button>}
            </div>
          </div>

          <div>
            <p className="mb-1.5 text-[13px] font-medium text-ink-label">Production tasks</p>
            <ul className="space-y-1.5">
              {f.tasks.map((t, i) => (
                <li key={t.id ?? i} className="flex items-center gap-2 rounded-xl bg-surface-soft px-3">
                  <input type="checkbox" id={`t${i}`} checked={t.done} onChange={() => set("tasks", f.tasks.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))} className="size-5 accent-accent" />
                  <label htmlFor={`t${i}`} className={`flex-1 py-3 text-sm ${t.done ? "text-ink-2 line-through" : ""}`}>{t.title}</label>
                  {canEdit && <button type="button" aria-label={`Remove task ${t.title}`} onClick={() => set("tasks", f.tasks.filter((_, j) => j !== i))} className="grid size-11 place-items-center text-ink-2 hover:text-danger"><Trash2 className="size-4" aria-hidden /></button>}
                </li>
              ))}
            </ul>
            {canEdit && <div className="mt-2 flex gap-2"><Input aria-label="New task" placeholder="e.g. Shoot footage, edit reel, design cover" value={newTask} onChange={(e) => setNewTask(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTask(); } }} /><Button type="button" variant="secondary" onClick={addTask}><Plus className="size-4" aria-hidden />Add</Button></div>}
          </div>
        </fieldset>

        <ErrorNote error={save.error ?? del.error ?? dup.error} />
        {canEdit && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-divider pt-4">
            <div className="flex gap-2">
              {entry && <Button type="button" variant="secondary" disabled={busy} loading={dup.isPending} onClick={() => dup.mutate()}><Copy className="size-4" aria-hidden />Duplicate</Button>}
              {entry && <Button type="button" variant="danger" disabled={busy} loading={del.isPending} onClick={() => { if (confirm("Delete this post?")) del.mutate(); }}>Delete</Button>}
            </div>
            <Button type="submit" disabled={busy || !f.platforms.length} loading={save.isPending}>{entry ? "Save changes" : "Add post"}</Button>
          </div>
        )}
      </form>
      {entry && <div className="mt-5 space-y-4"><Discussion type="entry" id={entry.id} /><LinkedRecords type="entry" id={entry.id} /></div>}
    </Modal>
    {picker && (
      <Modal wide title="Attach media" onClose={() => setPicker(false)}>
        <MediaBrowser selected={f.media_ids} onToggle={(a) => set("media_ids", f.media_ids.includes(a.id) ? f.media_ids.filter((x) => x !== a.id) : [...f.media_ids, a.id])} />
        <div className="mt-4 text-right"><Button onClick={() => setPicker(false)}>Done</Button></div>
      </Modal>
    )}
  </>);
}
