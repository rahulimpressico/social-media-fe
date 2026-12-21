import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button, Card, ErrorNote, Field, Input, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { ImageField } from "../modules/fields";
import { RichText } from "../modules/rich";
import { useCurrentWorkspace } from "../workspace/hooks";
import { useAssets } from "../media/hooks";
import { Thumb } from "../media/MediaPage";

type G = { guidelines: string; color_palette: string[]; marketing_goals: string; important_links: { label: string; url: string }[]; logo_media_id: string | null; visual_media_ids: string[] };
const EMPTY: G = { guidelines: "", color_palette: [], marketing_goals: "", important_links: [], logo_media_id: null, visual_media_ids: [] };

/** Manual brand kit: guidelines, colours, logo and visuals, goals, key links. Audience, positioning, voice and products live in the profile above. */
export function BrandGuidelines({ brandId, canEdit }: { brandId: string; canEdit: boolean }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const url = `/workspaces/${ws!.id}/brands/${brandId}/guidelines`;
  const q = useQuery({ queryKey: ["guidelines", ws?.id, brandId], queryFn: () => api<G>(url) });
  const [g, setG] = useState<G>(EMPTY);
  const [color, setColor] = useState("#0b8577");
  useEffect(() => { if (q.data) setG({ ...EMPTY, ...q.data }); }, [q.data]);
  const save = useMutation({ mutationFn: () => api<G>(url, { method: "PUT", json: g }), onSuccess: () => qc.invalidateQueries({ queryKey: ["guidelines", ws?.id, brandId] }) });
  const visuals = useAssets(g.visual_media_ids);
  const set = <K extends keyof G>(k: K, v: G[K]) => setG((s) => ({ ...s, [k]: v }));
  if (q.isLoading) return <Spinner />;
  return (
    <Card className="mt-6 p-5">
      <h2 className="font-display text-lg font-bold">Brand guidelines &amp; assets</h2>
      <p className="mb-4 text-sm text-ink-2">Your brand kit, maintained by hand.</p>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <fieldset disabled={!canEdit} className="space-y-5">
          <div><span className="mb-1.5 block text-[13px] font-medium text-ink-label">Brand guidelines</span><RichText label="Brand guidelines" value={g.guidelines} onChange={(v) => set("guidelines", v)} rows={6} maxLength={10000} /></div>
          <div><span className="mb-1.5 block text-[13px] font-medium text-ink-label">Marketing goals</span><RichText label="Marketing goals" value={g.marketing_goals} onChange={(v) => set("marketing_goals", v)} rows={4} maxLength={4000} /></div>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-ink-label">Colour palette</span>
            <div className="flex flex-wrap items-center gap-2">
              {g.color_palette.map((c) => <span key={c} className="inline-flex items-center gap-2 rounded-full bg-surface-soft py-1 pl-1 pr-1 text-xs font-medium"><span className="size-6 rounded-full border border-border-soft" style={{ background: c }} aria-hidden />{c}<button type="button" aria-label={`Remove colour ${c}`} onClick={() => set("color_palette", g.color_palette.filter((x) => x !== c))} className="grid size-7 place-items-center rounded-full hover:bg-accent-soft"><X className="size-3.5" aria-hidden /></button></span>)}
              {canEdit && g.color_palette.length < 12 && <><input type="color" aria-label="Pick a colour" value={color} onChange={(e) => setColor(e.target.value)} className="size-11 rounded-xl border border-border-soft bg-surface p-1" /><Button type="button" variant="secondary" onClick={() => !g.color_palette.includes(color) && set("color_palette", [...g.color_palette, color])}><Plus className="size-4" aria-hidden />Add colour</Button></>}
            </div>
          </div>
          <div><span className="mb-1.5 block text-[13px] font-medium text-ink-label">Logo</span><ImageField value={g.logo_media_id} onChange={(v) => set("logo_media_id", v)} /></div>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-ink-label">Visual assets</span>
            <div className="flex flex-wrap gap-2">{g.visual_media_ids.map((id) => <div key={id} className="relative size-20 overflow-hidden rounded-xl bg-surface-soft">{visuals[id] && <Thumb a={visuals[id]} className="size-full" />}{canEdit && <button type="button" aria-label="Remove visual" onClick={() => set("visual_media_ids", g.visual_media_ids.filter((x) => x !== id))} className="absolute right-0.5 top-0.5 grid size-7 place-items-center rounded-full bg-surface/90"><X className="size-3.5" aria-hidden /></button>}</div>)}</div>
            {canEdit && g.visual_media_ids.length < 20 && <div className="mt-2"><ImageField value={null} label="Add a visual" onChange={(v) => v && !g.visual_media_ids.includes(v) && set("visual_media_ids", [...g.visual_media_ids, v])} /></div>}
          </div>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-ink-label">Important links</span>
            <div className="space-y-2">{g.important_links.map((l, i) => (
              <div key={i} className="flex gap-2"><Input aria-label={`Link ${i + 1} label`} placeholder="Label" className="sm:w-48" value={l.label} onChange={(e) => set("important_links", g.important_links.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} /><Input aria-label={`Link ${i + 1} URL`} placeholder="https://" value={l.url} onChange={(e) => set("important_links", g.important_links.map((x, j) => (j === i ? { ...x, url: e.target.value } : x)))} />
                <button type="button" aria-label={`Remove link ${i + 1}`} onClick={() => set("important_links", g.important_links.filter((_, j) => j !== i))} className="grid size-11 shrink-0 place-items-center text-ink-2 hover:text-danger"><Trash2 className="size-4" aria-hidden /></button></div>))}
              <Button type="button" variant="secondary" onClick={() => set("important_links", [...g.important_links, { label: "", url: "" }])}><Plus className="size-4" aria-hidden />Add link</Button></div>
          </div>
        </fieldset>
        <ErrorNote error={q.error ?? save.error} />
        {canEdit ? <div className="flex items-center gap-3"><Button type="submit" loading={save.isPending}>Save guidelines</Button><span role="status" className="text-sm text-success">{save.isSuccess && !save.isPending ? "Saved" : ""}</span></div> : <p className="text-sm text-ink-2">Managers and above can edit brand guidelines.</p>}
      </form>
    </Card>
  );
}
