import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Card, ErrorNote, Field, Input, PageHeader, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { atLeast, useCurrentWorkspace } from "../workspace/hooks";

type Item = { id: string; title: string; kind: string; summary: string; brand_name: string; tags: string[]; created_at: string };
const area = "w-full rounded-xl border border-border-soft bg-surface-soft p-3.5 text-base focus:border-accent focus:outline-none sm:text-sm";

export function ResearchLibrary() {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [f, setF] = useState({ title: "", summary: "" });
  const base = `/workspaces/${ws!.id}/research`;
  const list = useQuery({ queryKey: ["research", ws?.id, q], queryFn: () => api<{ items: Item[] }>(`${base}?q=${encodeURIComponent(q)}`) });
  const done = () => qc.invalidateQueries({ queryKey: ["research"] });
  const add = useMutation({ mutationFn: () => api(base, { method: "POST", json: { ...f, kind: "report" } }), onSuccess: () => { setF({ title: "", summary: "" }); done(); } });
  const del = useMutation({ mutationFn: (id: string) => api(`${base}/${id}`, { method: "DELETE" }), onSuccess: done });
  const edit = atLeast(ws?.role, "editor");
  return (
    <>
      <PageHeader title="Research Library" description="Your saved research: notes, reports and AI competitor briefs." />
      {edit && (
        <Card className="mb-4 p-5">
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); add.mutate(); }}>
            <Field label="Title"><Input required maxLength={200} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
            <Field label="Notes"><textarea rows={4} maxLength={20000} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} className={area} /></Field>
            <ErrorNote error={add.error} />
            <Button type="submit" loading={add.isPending}>Save</Button>
          </form>
        </Card>
      )}
      <Input aria-label="Search research" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} className="mb-3" />
      {list.isLoading ? <Spinner /> : !list.data?.items.length ? <p className="rounded-2xl bg-surface-soft p-4 text-center text-sm text-ink-2">Nothing saved yet.</p> : (
        <ul className="space-y-3">{list.data.items.map((r) => (
          <li key={r.id}><Card className="p-4">
            <div className="flex items-start justify-between gap-2"><div><h3 className="font-semibold">{r.title}</h3><p className="text-xs text-ink-2">{r.kind.replace("_", " ")}{r.brand_name && ` · ${r.brand_name}`} · {new Date(r.created_at).toLocaleDateString()}</p></div>
              {edit && <Button variant="ghost" onClick={() => confirm("Delete this item?") && del.mutate(r.id)}>Delete</Button>}</div>
            <p className="mt-2 whitespace-pre-wrap text-sm">{r.summary}</p>
          </Card></li>))}</ul>
      )}
    </>
  );
}
