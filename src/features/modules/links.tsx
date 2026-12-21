import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { History, Link2, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button, ErrorNote, Input, Select, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { atLeast, useCurrentWorkspace } from "../workspace/hooks";
import { cap, LINK_TYPES, type LinkType } from "./hooks";

type Linked = { link_id: string; type: LinkType; id: string; label: string; title: string; href: string };

/** Everything related to a record, from any module, with one-click navigation. Records are linked, never copied. */
export function LinkedRecords({ type, id }: { type: LinkType; id: string }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const canEdit = atLeast(ws?.role, "editor");
  const [adding, setAdding] = useState(false);
  const [kind, setKind] = useState<LinkType>(LINK_TYPES.find(([t]) => t !== type)![0]);
  const [q, setQ] = useState("");
  const base = `/workspaces/${ws?.id}`;
  const key = ["links", ws?.id, type, id];
  const list = useQuery({ queryKey: key, queryFn: () => api<Linked[]>(`${base}/links?type=${type}&id=${id}`), enabled: !!ws });
  const results = useQuery({ queryKey: ["link-search", ws?.id, kind, q], queryFn: () => api<{ id: string; title: string }[]>(`${base}/links/search?type=${kind}&q=${encodeURIComponent(q)}`), enabled: adding && !!ws });
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const add = useMutation({ mutationFn: (bid: string) => api(`${base}/links`, { method: "POST", json: { a_type: type, a_id: id, b_type: kind, b_id: bid } }), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (lid: string) => api(`${base}/links/${lid}`, { method: "DELETE" }), onSuccess: refresh });
  const linkedIds = new Set(list.data?.filter((x) => x.type === kind).map((x) => x.id));
  const own = (x: { id: string }) => !(kind === type && x.id === id);

  return (
    <section aria-label="Linked records" className="rounded-2xl bg-surface-soft p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 font-display font-bold"><Link2 className="size-4" aria-hidden />Linked records</h3>
        {canEdit && <Button variant="secondary" onClick={() => setAdding((v) => !v)} aria-expanded={adding}>{adding ? "Done" : "Link a record"}</Button>}
      </div>
      <ErrorNote error={list.error ?? add.error ?? remove.error} />
      {list.isLoading ? <Spinner /> : !list.data?.length ? <p className="text-sm text-ink-2">Nothing linked yet.</p> : (
        <ul className="space-y-1">{list.data.map((x) => (
          <li key={x.link_id} className="flex items-center gap-2 rounded-xl bg-surface px-3">
            <span className="w-24 shrink-0 text-xs font-medium text-ink-2">{x.label}</span>
            <Link to={x.href} className="min-w-0 flex-1 truncate py-3 text-sm font-medium text-accent-ink hover:underline">{x.title}</Link>
            {canEdit && <button type="button" aria-label={`Unlink ${x.title}`} onClick={() => remove.mutate(x.link_id)} className="grid size-11 place-items-center text-ink-2 hover:text-danger"><X className="size-4" aria-hidden /></button>}
          </li>))}</ul>
      )}
      {adding && (
        <div className="mt-3 space-y-2 rounded-xl bg-surface p-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Select aria-label="Record type" className="sm:w-48" value={kind} onChange={(e) => setKind(e.target.value as LinkType)}>{LINK_TYPES.map(([t, l]) => <option key={t} value={t}>{l}</option>)}</Select>
            <Input aria-label="Search records" placeholder="Search by title" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          {results.isLoading ? <Spinner /> : (
            <ul className="max-h-48 space-y-1 overflow-auto">{results.data?.filter(own).map((r) => (
              <li key={r.id}><button type="button" disabled={linkedIds.has(r.id) || add.isPending} onClick={() => add.mutate(r.id)} className="flex min-h-11 w-full items-center justify-between rounded-xl px-3 text-left text-sm hover:bg-accent-soft disabled:opacity-50"><span className="truncate">{r.title}</span><span className="text-xs text-ink-2">{linkedIds.has(r.id) ? "Linked" : "Link"}</span></button></li>))}
              {!results.data?.filter(own).length && <li className="px-3 py-2 text-sm text-ink-2">No {cap(kind).toLowerCase()} records found.</li>}</ul>
          )}
        </div>
      )}
    </section>
  );
}

type Version = { id: string; version: number; user: string; created_at: string; snapshot: Record<string, unknown> };

/** Version history with restore, for strategies, campaigns and research. `path` is the module's API path, e.g. "strategies". */
export function Versions({ path, id, onRestored, canEdit }: { path: string; id: string; onRestored: () => void; canEdit: boolean }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const base = `/workspaces/${ws?.id}/${path}/${id}`;
  const q = useQuery({ queryKey: ["versions", ws?.id, path, id], queryFn: () => api<Version[]>(`${base}/versions`), enabled: !!ws });
  const restore = useMutation({ mutationFn: (vid: string) => api(`${base}/versions/${vid}/restore`, { method: "POST" }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["versions", ws?.id, path, id] }); onRestored(); } });
  const changed = (v: Version, older?: Version) => (older ? Object.keys(v.snapshot).filter((k) => JSON.stringify(v.snapshot[k]) !== JSON.stringify(older.snapshot[k])).map(cap).join(", ") || "No content change" : "Created");
  return (
    <section aria-label="Version history" className="rounded-2xl bg-surface-soft p-4">
      <h3 className="mb-2 flex items-center gap-2 font-display font-bold"><History className="size-4" aria-hidden />Version history</h3>
      <ErrorNote error={q.error ?? restore.error} />
      {q.isLoading ? <Spinner /> : (
        <ol className="space-y-1">{q.data?.map((v, i) => (
          <li key={v.id} className="flex items-center gap-2 rounded-xl bg-surface px-3 py-2 text-sm">
            <span className="w-10 shrink-0 font-semibold tabular-nums">v{v.version}</span>
            <span className="min-w-0 flex-1"><span className="block truncate">{changed(v, q.data![i + 1])}</span><span className="text-xs text-ink-2">{v.user} · {new Date(v.created_at).toLocaleString()}</span></span>
            {i === 0 ? <span className="text-xs text-ink-2">Current</span> : canEdit && <Button variant="secondary" loading={restore.isPending && restore.variables === v.id} onClick={() => confirm(`Restore version ${v.version}? It becomes a new version.`) && restore.mutate(v.id)}>Restore</Button>}
          </li>))}</ol>
      )}
    </section>
  );
}
