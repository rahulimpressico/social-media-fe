import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ExternalLink, Link2, Pencil, StickyNote, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, Empty, ErrorNote, Input, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { useAuth } from "../../store/auth";
import { atLeast, useCurrentWorkspace } from "../workspace/hooks";

export type EntityType = "brand" | "competitor" | "media" | "calendar" | "calendar_entry";
type Note = { id: string; kind: "note" | "reference"; title: string; body: string; url: string; created_by: string | null; author_name: string; created_at: string; updated_at: string };

const area = "w-full rounded-md border border-zinc-200 bg-white px-3 py-2 text-sm shadow-xs focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

/** Notes (free text) and references (links) attached to any manual-entry item. Reusable: drop it next to any entity. */
export function NotesPanel({ entityType, entityId, className }: { entityType: EntityType; entityId: string; className?: string }) {
  const { ws } = useCurrentWorkspace();
  const me = useAuth((s) => s.user);
  const qc = useQueryClient();
  const [tab, setTab] = useState<"note" | "reference">("note");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: "", body: "", url: "" });
  const key = ["notes", ws?.id, entityType, entityId];
  const list = useQuery({ queryKey: key, queryFn: () => api<Note[]>(`/workspaces/${ws!.id}/notes?entity_type=${entityType}&entity_id=${entityId}`), enabled: !!ws });
  const canWrite = atLeast(ws?.role, "editor"), isManager = atLeast(ws?.role, "manager");
  const done = () => { qc.invalidateQueries({ queryKey: key }); setEditing(null); setDraft({ title: "", body: "", url: "" }); };
  const save = useMutation({
    mutationFn: () => editing
      ? api(`/workspaces/${ws!.id}/notes/${editing}`, { method: "PATCH", json: draft })
      : api(`/workspaces/${ws!.id}/notes`, { method: "POST", json: { entity_type: entityType, entity_id: entityId, kind: tab, ...draft } }),
    onSuccess: done,
  });
  const del = useMutation({ mutationFn: (id: string) => api(`/workspaces/${ws!.id}/notes/${id}`, { method: "DELETE" }), onSuccess: done });
  const items = (list.data ?? []).filter((n) => n.kind === tab);
  const count = (k: Note["kind"]) => list.data?.filter((n) => n.kind === k).length ?? 0;
  const startEdit = (n: Note) => { setEditing(n.id); setDraft({ title: n.title, body: n.body, url: n.url }); };
  const reset = () => { setEditing(null); setDraft({ title: "", body: "", url: "" }); save.reset(); };
  const ready = tab === "note" ? !!draft.body.trim() : !!draft.url.trim();

  return (
    <section className={clsx("rounded-xl border border-zinc-200 bg-white", className)} aria-label="Notes and references">
      <div role="tablist" className="flex border-b border-zinc-100 px-2">
        {([["note", "Notes", StickyNote], ["reference", "References", Link2]] as const).map(([k, label, Icon]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => { setTab(k); reset(); }} className={clsx("flex h-11 items-center gap-1.5 border-b-2 px-3 text-[13px] font-medium", tab === k ? "border-brand-600 text-zinc-900" : "border-transparent text-zinc-500 hover:text-zinc-800")}>
            <Icon className="size-3.5" aria-hidden />{label}<span className="rounded-full bg-zinc-100 px-1.5 text-[11px] tabular-nums text-zinc-600">{count(k)}</span>
          </button>))}
      </div>
      <div className="p-3">
        {canWrite && (
          <form onSubmit={(e) => { e.preventDefault(); if (ready) save.mutate(); }} className="mb-3 space-y-2">
            {tab === "reference" && <>
              <Input aria-label="Link" placeholder="https://example.com/article" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.target.value })} />
              <Input aria-label="Title (optional)" placeholder="Title (optional)" maxLength={200} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            </>}
            <textarea aria-label={tab === "note" ? "Note" : "Comment (optional)"} rows={tab === "note" ? 3 : 2} maxLength={8000} placeholder={tab === "note" ? "Write a note…" : "Why is this link useful? (optional)"} value={draft.body} onChange={(e) => setDraft({ ...draft, body: e.target.value })} className={area} />
            <ErrorNote error={save.error} />
            <div className="flex gap-2"><Button type="submit" disabled={!ready} loading={save.isPending}>{editing ? "Save changes" : tab === "note" ? "Add note" : "Add reference"}</Button>{editing && <Button type="button" variant="ghost" onClick={reset}>Cancel</Button>}</div>
          </form>)}
        <ErrorNote error={del.error} />
        {list.isLoading ? <div className="grid place-items-center py-4"><Spinner /></div> : !items.length
          ? <Empty icon={tab === "note" ? <StickyNote className="size-[18px]" /> : <Link2 className="size-[18px]" />} title={tab === "note" ? "No notes yet" : "No references yet"}>{canWrite ? (tab === "note" ? "Jot down observations, decisions or follow-ups." : "Save articles, posts or pages worth coming back to.") : "Nothing has been added here."}</Empty>
          : <ul className="divide-y divide-zinc-100">{items.map((n) => {
            const mine = n.created_by === me?.id;
            return (
              <li key={n.id} className="py-2.5">
                {n.kind === "reference" && <a href={n.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 break-all font-medium text-brand-600 hover:underline">{n.title || n.url}<ExternalLink className="size-3 shrink-0" aria-hidden /></a>}
                {n.kind === "reference" && <p className="break-all text-xs text-zinc-400">{n.url}</p>}
                {n.body && <p className="mt-0.5 whitespace-pre-wrap break-words text-sm">{n.body}</p>}
                <p className="mt-1 flex items-center gap-2 text-xs text-zinc-500">
                  <span>{n.author_name || "Unknown"} · {new Date(n.created_at).toLocaleString()}{n.updated_at !== n.created_at && " · edited"}</span>
                  {canWrite && (mine || isManager) && <span className="ml-auto flex gap-1">
                    <button aria-label="Edit" onClick={() => startEdit(n)} className="grid size-11 place-items-center rounded-full hover:bg-zinc-100 sm:size-8"><Pencil className="size-3.5" /></button>
                    <button aria-label="Delete" onClick={() => confirm(`Delete this ${n.kind}?`) && del.mutate(n.id)} className="grid size-11 place-items-center rounded-full hover:bg-zinc-100 hover:text-red-600 sm:size-8"><Trash2 className="size-3.5" /></button>
                  </span>}
                </p>
              </li>);
          })}</ul>}
      </div>
    </section>
  );
}
