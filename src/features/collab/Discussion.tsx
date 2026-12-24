import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, ErrorNote } from "../../components/ui";
import { api } from "../../services/api";
import { useAuth } from "../../store/auth";
import { atLeast, useCurrentWorkspace } from "../workspace/hooks";

type Item = { id: string; user_id: string | null; author: string; kind: string; body: string; created_at: string };
type Thread = { state: "" | "requested" | "team_approved" | "approved" | "changes"; items: Item[] };
const STATE = { requested: ["In review", "bg-warn/15 text-warn"], team_approved: ["Team approved", "bg-warn/15 text-warn"], approved: ["Approved", "bg-success-bg text-success"], changes: ["Changes requested", "bg-danger/10 text-danger"] } as const;
const EVENT: Record<string, string> = { review_requested: "asked for a review", team_approved: "passed team review", approved: "gave final approval", changes_requested: "asked for changes" };

/** Comments and the review loop for any record (post, sheet row, idea, task...). Editors request a review; managers approve or send it back. */
export function Discussion({ type, id }: { type: string; id: string }) {
  const { ws } = useCurrentWorkspace();
  const me = useAuth((s) => s.user?.id);
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const base = `/workspaces/${ws?.id}`;
  const key = ["thread", ws?.id, type, id];
  const q = useQuery({ queryKey: key, queryFn: () => api<Thread>(`${base}/comments?type=${type}&id=${id}`), enabled: !!ws });
  const done = (t: Thread) => { qc.setQueryData(key, t); qc.invalidateQueries({ queryKey: ["pending-reviews"] }); };
  const post = useMutation({ mutationFn: () => api<Thread>(`${base}/comments`, { method: "POST", json: { type, id, body: text } }), onSuccess: (t) => { setText(""); done(t); } });
  const act = useMutation({ mutationFn: (v: { action: "request" | "team_approve" | "approve" | "changes"; note?: string }) => api<Thread>(`${base}/reviews`, { method: "POST", json: { type, id, ...v, note: v.note ?? "" } }), onSuccess: done });
  const del = useMutation({ mutationFn: (cid: string) => api(`${base}/comments/${cid}`, { method: "DELETE" }), onSuccess: () => qc.invalidateQueries({ queryKey: key }) });
  const canComment = atLeast(ws, "editor"), canApprove = atLeast(ws, "manager"), canReview = atLeast(ws, "team_lead");
  const s = q.data?.state ? STATE[q.data.state] : null;
  const changes = () => { const note = prompt("What needs to change?")?.trim(); if (note) act.mutate({ action: "changes", note }); };
  return (
    <section aria-label="Comments and review" className="space-y-3 rounded-2xl bg-surface-soft p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-sm font-semibold">Review &amp; comments</h3>
        {s && <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${s[1]}`}>{s[0]}</span>}
        <div className="ml-auto flex gap-2">
          {canComment && q.data?.state !== "requested" && q.data?.state !== "approved" && <Button type="button" variant="secondary" loading={act.isPending} onClick={() => act.mutate({ action: "request" })}>Request review</Button>}
          {canReview && (q.data?.state === "requested" || q.data?.state === "team_approved") && <Button type="button" variant="secondary" onClick={changes}>Request changes</Button>}
          {canReview && !canApprove && q.data?.state === "requested" && <Button type="button" loading={act.isPending} onClick={() => act.mutate({ action: "team_approve" })}>Approve (team)</Button>}
          {canApprove && (q.data?.state === "requested" || q.data?.state === "team_approved") && <Button type="button" loading={act.isPending} onClick={() => act.mutate({ action: "approve" })}>Final approve</Button>}
        </div>
      </div>
      <ErrorNote error={q.error ?? post.error ?? act.error ?? del.error} />
      {q.data?.items.length ? <ul className="space-y-2">{q.data.items.map((c) => (
        <li key={c.id} className="rounded-xl bg-surface p-3 text-sm">
          <div className="flex items-center gap-2 text-xs text-ink-2"><strong className="text-ink">{c.author}</strong>{EVENT[c.kind] && <span>{EVENT[c.kind]}</span>}<time>{new Date(c.created_at).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</time>
            {(c.user_id === me || canApprove) && <button type="button" aria-label="Delete comment" onClick={() => confirm("Delete this comment?") && del.mutate(c.id)} className="ml-auto text-ink-2 hover:text-danger"><Trash2 className="size-3.5" aria-hidden /></button>}</div>
          {c.body && <p className="mt-1 whitespace-pre-wrap">{c.body}</p>}
        </li>))}</ul> : <p className="text-sm text-ink-2">No comments yet.</p>}
      {canComment && <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) post.mutate(); }}>
        <input aria-label="Add a comment" value={text} maxLength={2000} onChange={(e) => setText(e.target.value)} placeholder="Write a comment…" className="h-control min-w-0 flex-1 rounded-xl border border-border-soft bg-surface px-3.5 text-base focus:border-accent focus:outline-none focus:ring-[3px] focus:ring-accent/25 sm:text-sm" />
        <Button type="submit" loading={post.isPending} disabled={!text.trim()}>Post</Button>
      </form>}
    </section>
  );
}
