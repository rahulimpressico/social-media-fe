import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Sparkles } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Button, Card, ErrorNote, Field, PageHeader, Select, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { useBrands, useCompetitors } from "../brands/hooks";
import { atLeast, useCurrentWorkspace } from "../workspace/hooks";

const MODES = {
  research: { title: "Competitor Research", desc: "A research brief on each competitor, built from your notes and their public website." },
  compare: { title: "Competitor Comparison", desc: "Your brand compared side by side with your competitors." },
  outperform: { title: "Outperform Competitors", desc: "Gaps to exploit and a 30-day action plan to beat them on social." },
} as const;
type Mode = keyof typeof MODES;
type Res = { mode: Mode; text: string; model: string; key_used: string; competitors: string[] };

export function CompetitorAi() {
  const mode = ((useParams().mode as Mode) in MODES ? useParams().mode : "research") as Mode;
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const brands = useBrands();
  const [brandId, setBrandId] = useState("");
  const brand = brandId || brands.data?.[0]?.id || "";
  const comps = useCompetitors(brand);
  const run = useMutation({ mutationFn: () => api<Res>(`/workspaces/${ws!.id}/ai/competitors/${mode}`, { method: "POST", json: { brand_id: brand } }) });
  const save = useMutation({
    mutationFn: () => api(`/workspaces/${ws!.id}/research`, { method: "POST", json: { title: `${MODES[mode].title}: ${run.data!.competitors.join(", ")}`.slice(0, 200), kind: "competitor_observation", summary: run.data!.text.slice(0, 20000), brand_id: brand, tags: ["ai-generated"] } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["research"] }),
  });
  const m = MODES[mode];
  const shown = run.data?.mode === mode ? run.data : undefined;
  return (
    <>
      <div role="tablist" aria-label="Competitor tools" className="mb-4 flex gap-1 overflow-x-auto">
        {(Object.keys(MODES) as Mode[]).map((k) => <Link key={k} role="tab" aria-selected={k === mode} to={`/competitors/${k}`} className={`flex min-h-11 shrink-0 items-center rounded-2xl px-4 text-sm font-semibold ${k === mode ? "bg-accent-soft text-accent-ink" : "text-ink-2 hover:bg-surface-soft"}`}>{MODES[k].title.replace("Competitor ", "")}</Link>)}
      </div>
      <PageHeader title={m.title} description={m.desc + " AI-generated draft, so review before using."} />
      <Card className="mb-4 space-y-4 p-5">
        {brands.isLoading ? <Spinner /> : !brands.data?.length ? <p className="text-sm">Add a brand first in <Link to="/brands" className="font-semibold text-accent-ink underline">My Brands</Link>.</p> : (<>
          <Field label="Brand"><Select value={brand} onChange={(e) => { setBrandId(e.target.value); run.reset(); }}>{brands.data.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
          <p className="text-sm text-ink-2">{comps.data?.length ? <>Competitors: <strong>{comps.data.slice(0, 5).map((c) => c.name).join(", ")}</strong></> : <>No competitors yet. Add them on the <Link to={`/brands/${brand}`} className="font-semibold text-accent-ink underline">brand page</Link>.</>}</p>
          {atLeast(ws, "editor") && <Button loading={run.isPending} disabled={!comps.data?.length} onClick={() => run.mutate()}><Sparkles className="size-4" aria-hidden />Generate</Button>}
        </>)}
      </Card>
      <ErrorNote error={run.error ?? save.error} />
      {run.isPending ? <div className="grid place-items-center py-10"><Spinner /></div> : shown && (
        <Card className="p-5">
          <p className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-xs font-medium text-accent-ink"><Sparkles className="size-3" aria-hidden />AI-generated · {shown.model} · {shown.key_used} key</p>
          <p className="whitespace-pre-wrap">{shown.text}</p>
          <Button className="mt-4" variant="secondary" loading={save.isPending} disabled={save.isSuccess} onClick={() => save.mutate()}>{save.isSuccess ? "Saved to Research Library" : "Save to Research Library"}</Button>
        </Card>
      )}
    </>
  );
}
