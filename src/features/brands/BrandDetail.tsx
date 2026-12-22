import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Pencil, Plus, RefreshCw, Sparkles, Trash2, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import { Button, Card, Empty, ErrorNote, Field, Input, Modal, PageHeader, PlatformBadge, Spinner, platformName } from "../../components/ui";
import { api } from "../../services/api";
import { atLeast, useCurrentWorkspace } from "../workspace/hooks";
import { NotesPanel } from "../notes/NotesPanel";
import { BrandGuidelines } from "./BrandGuidelines";
import { BrandFormModal } from "./BrandsPage";
import { useBrand, useCompetitors, useProfile, type Competitor, type ProfileData } from "./hooks";

const LISTS: [keyof ProfileData, string][] = [["products_services", "Products & services"], ["target_audience", "Target audience"], ["value_propositions", "Value propositions"], ["key_messaging", "Key messaging"], ["content_themes", "Content themes"], ["blog_topics", "Blog topics"], ["landing_page_notes", "Landing page notes"]];
const TEXTS: [keyof ProfileData, string, boolean][] = [["business_description", "Business description", true], ["industry", "Industry", false], ["brand_positioning", "Brand positioning", true], ["tone_of_voice", "Tone of voice", false]];

function KnowledgeProfile({ brandId, website, canEdit }: { brandId: string; website: string; canEdit: boolean }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const profile = useProfile(brandId);
  const [draft, setDraft] = useState<ProfileData | null>(null);
  useEffect(() => { if (profile.data) setDraft(profile.data.data); }, [profile.data]);
  const base = `/workspaces/${ws?.id}/brands/${brandId}/profile`;
  const done = () => { qc.invalidateQueries({ queryKey: ["profile", ws?.id, brandId] }); qc.invalidateQueries({ queryKey: ["brands", ws?.id] }); };
  const extract = useMutation({ mutationFn: () => api(`${base}/extract`, { method: "POST" }), onSuccess: done });
  const save = useMutation({ mutationFn: () => api(base, { method: "PUT", json: { data: draft } }), onSuccess: done });
  const p = profile.data;
  const dirty = !!p && !!draft && JSON.stringify(p.data) !== JSON.stringify(draft);
  const edited = (k: string) => p?.edited_fields.includes(k) && <span className="ml-2 rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-medium text-brand-700">Edited by you</span>;
  const set = <K extends keyof ProfileData>(k: K, v: ProfileData[K]) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  return (
    <Card className="mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 px-4 py-3">
        <div><h2 className="font-medium">Brand knowledge profile</h2><p className="text-xs text-zinc-500">Extracted from your website by AI, then yours to correct. Edited fields are never overwritten.</p></div>
        {canEdit && <Button variant="secondary" disabled={!website} loading={extract.isPending} onClick={() => extract.mutate()}>{p?.status === "empty" ? <><Sparkles className="size-4" />Analyze website</> : <><RefreshCw className="size-4" />Re-analyze website</>}</Button>}
      </div>
      <div className="p-4">
        <ErrorNote error={extract.error ?? save.error} />
        {extract.isPending && <p role="status" className="mb-3 rounded-md bg-zinc-50 px-3 py-2 text-sm text-zinc-600">Reading your website and extracting facts. This can take up to a minute.</p>}
        {!website && <p className="mb-3 text-sm text-amber-700">Add a website to this brand (Edit) so it can be analyzed.</p>}
        {profile.isLoading || !draft ? <div className="grid place-items-center py-8"><Spinner /></div> : p?.status === "empty" && !dirty ? (
          <Empty icon={<Sparkles className="size-6" />} title="No profile yet">{website ? "Analyze your website to draft the profile. You can fill it in by hand too." : "Add a website, or fill the profile in by hand below."}</Empty>
        ) : null}
        {draft && (
          <div className="space-y-4">
            {TEXTS.map(([k, label, multi]) => (
              <label key={k} className="block space-y-1.5"><span className="text-[13px] font-medium text-zinc-700">{label}{edited(k)}</span>
                {multi ? <textarea rows={3} disabled={!canEdit} value={draft[k] as string} onChange={(e) => set(k, e.target.value as never)} className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm shadow-xs focus:border-brand-500 focus:outline-none disabled:bg-zinc-50" />
                  : <Input disabled={!canEdit} value={draft[k] as string} onChange={(e) => set(k, e.target.value as never)} />}
              </label>))}
            <div className="grid gap-4 md:grid-cols-2">
              {LISTS.map(([k, label]) => (
                <label key={k} className="block space-y-1.5"><span className="text-[13px] font-medium text-zinc-700">{label} <span className="font-normal text-zinc-400">(one per line)</span>{edited(k)}</span>
                  <textarea rows={4} disabled={!canEdit} value={(draft[k] as string[]).join("\n")} onChange={(e) => set(k, e.target.value.split("\n").map((s) => s.trim()).filter(Boolean) as never)} className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm shadow-xs focus:border-brand-500 focus:outline-none disabled:bg-zinc-50" /></label>))}
            </div>
            {canEdit && <div className="flex items-center gap-3"><Button disabled={!dirty} loading={save.isPending} onClick={() => save.mutate()}>Save profile</Button>{dirty && <span className="text-xs text-zinc-500">Unsaved changes</span>}</div>}
          </div>
        )}
        {!!p?.sources.length && (
          <details className="mt-4 text-sm"><summary className="cursor-pointer text-zinc-600">Sources ({p.sources.length} pages{p.extracted_at ? `, read ${new Date(p.extracted_at).toLocaleString()}` : ""})</summary>
            <ul className="mt-2 space-y-1">{p.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-600 hover:underline">{s.url}<ExternalLink className="size-3" /></a></li>)}</ul>
            {!!p.skipped_urls.length && <p className="mt-2 text-xs text-zinc-500">Skipped because the site's robots.txt disallows them: {p.skipped_urls.join(", ")}</p>}
          </details>)}
      </div>
    </Card>
  );
}

const compSchema = z.object({ name: z.string().trim().max(200), website: z.string().trim().max(500), industry: z.string().trim().max(120), profiles: z.string() });
type CompForm = z.infer<typeof compSchema>;

function CompetitorModal({ brandId, competitor, onClose }: { brandId: string; competitor?: Competitor; onClose: () => void }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const { register, handleSubmit } = useForm<CompForm>({ resolver: zodResolver(compSchema), defaultValues: { name: competitor?.name ?? "", website: competitor?.website ?? "", industry: competitor?.industry ?? "", profiles: "" } });
  const m = useMutation({
    mutationFn: async (v: CompForm) => {
      const profiles = v.profiles.split("\n").map((s) => s.trim()).filter(Boolean);
      if (!competitor) return api(`/workspaces/${ws!.id}/brands/${brandId}/competitors`, { method: "POST", json: { name: v.name || null, website: v.website, industry: v.industry, profiles } });
      await api(`/workspaces/${ws!.id}/competitors/${competitor.id}`, { method: "PATCH", json: { name: v.name, website: v.website, industry: v.industry } });
      for (const value of profiles) await api(`/workspaces/${ws!.id}/competitors/${competitor.id}/profiles`, { method: "POST", json: { value } });
    },
    onSettled: () => { qc.invalidateQueries({ queryKey: ["competitors", ws?.id, brandId] }); qc.invalidateQueries({ queryKey: ["brands", ws?.id] }); },
    onSuccess: onClose,
  });
  return (
    <Modal title={competitor ? `Edit ${competitor.name}` : "Add competitor"} onClose={onClose}>
      <form onSubmit={handleSubmit((v) => m.mutate(v))} className="space-y-4" noValidate>
        <ErrorNote error={m.error} />
        <Field label={competitor ? "Name" : "Name (optional)"}><Input autoFocus {...register("name")} placeholder="Defaults to the first profile or website" /></Field>
        <Field label="Website"><Input {...register("website")} placeholder="competitor.com" /></Field>
        <Field label="Industry (optional)"><Input {...register("industry")} /></Field>
        <label className="block space-y-1.5"><span className="text-[13px] font-medium text-zinc-700">{competitor ? "Add profiles" : "Profiles"} <span className="font-normal text-zinc-400">(one per line)</span></span>
          <textarea {...register("profiles")} rows={5} placeholder={"@competitor\nhttps://www.instagram.com/competitor/\nhttps://www.facebook.com/competitor\nhttps://www.linkedin.com/company/competitor/\nhttps://www.youtube.com/@competitor"} className="w-full rounded-md border border-zinc-200 px-3 py-2 text-sm shadow-xs focus:border-brand-500 focus:outline-none" />
          <span className="block text-xs text-zinc-500">Instagram, Facebook, LinkedIn, YouTube and TikTok. A name or @name alone is treated as Instagram.</span></label>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={m.isPending}>{competitor ? "Save" : "Add competitor"}</Button></div>
      </form>
    </Modal>
  );
}

function Competitors({ brandId, canEdit }: { brandId: string; canEdit: boolean }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const list = useCompetitors(brandId);
  const [modal, setModal] = useState<Competitor | "new" | null>(null);
  const [notesFor, setNotesFor] = useState<string | null>(null);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["competitors", ws?.id, brandId] }); qc.invalidateQueries({ queryKey: ["brands", ws?.id] }); };
  const del = useMutation({ mutationFn: (id: string) => api(`/workspaces/${ws!.id}/competitors/${id}`, { method: "DELETE" }), onSuccess: refresh });
  const rmProfile = useMutation({ mutationFn: (v: { cid: string; pid: string }) => api(`/workspaces/${ws!.id}/competitors/${v.cid}/profiles/${v.pid}`, { method: "DELETE" }), onSuccess: refresh });
  return (
    <Card>
      <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3"><h2 className="font-medium">Competitors</h2>{canEdit && <Button variant="secondary" onClick={() => setModal("new")}><Plus className="size-4" />Add competitor</Button>}</div>
      <ErrorNote error={del.error ?? rmProfile.error} />
      {list.isLoading ? <div className="grid place-items-center py-10"><Spinner /></div> : !list.data?.length
        ? <Empty icon={<Users className="size-6" />} title="No competitors yet">Add competitors by their Instagram, Facebook, LinkedIn or YouTube profile and website. Research on them comes next.</Empty>
        : <ul className="divide-y divide-zinc-100">{list.data.map((c) => (
          <li key={c.id} className="px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-medium">{c.name}</p>
              <span className="rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-600">{c.research_status === "not_researched" ? "Not researched yet" : c.research_status}</span>
              {c.website && <a href={c.website} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 text-xs text-brand-600 hover:underline sm:min-h-0">{c.website.replace(/^https?:\/\//, "")}<ExternalLink className="size-3" /></a>}
              {canEdit && <span className="ml-auto flex gap-1"><Button variant="ghost" aria-label={`Edit ${c.name}`} onClick={() => setModal(c)}><Pencil className="size-4" /></Button><Button variant="ghost" aria-label={`Delete ${c.name}`} onClick={() => confirm(`Delete ${c.name} and its research?`) && del.mutate(c.id)}><Trash2 className="size-4" /></Button></span>}
            </div>
            <ul className="mt-2 flex flex-wrap gap-2">{c.profiles.length ? c.profiles.map((p) => (
              <li key={p.id} className="flex items-center gap-1.5 rounded-full border border-zinc-200 pl-2 pr-1 text-xs sm:py-0.5 sm:pr-2"><PlatformBadge platform={p.platform} />
                <a href={p.canonical_url} target="_blank" rel="noreferrer" title={platformName(p.platform)} className="inline-flex min-h-11 items-center hover:underline sm:min-h-0">{p.handle}</a>
                {canEdit && <button aria-label={`Remove ${p.handle}`} onClick={() => rmProfile.mutate({ cid: c.id, pid: p.id })} className="grid size-11 place-items-center text-zinc-400 hover:text-red-600 sm:size-5">✕</button>}</li>)) : <li className="text-xs text-zinc-400">No social profiles added</li>}</ul>
            <button onClick={() => setNotesFor(notesFor === c.id ? null : c.id)} aria-expanded={notesFor === c.id} className="mt-1 inline-flex min-h-11 items-center text-xs font-medium text-brand-600 hover:underline sm:mt-2 sm:min-h-0">{notesFor === c.id ? "Hide notes & references" : "Notes & references"}</button>
            {notesFor === c.id && <NotesPanel entityType="competitor" entityId={c.id} className="mt-2" />}
          </li>))}</ul>}
      {modal && <CompetitorModal brandId={brandId} competitor={modal === "new" ? undefined : modal} onClose={() => setModal(null)} />}
    </Card>
  );
}

export function BrandDetail() {
  const { id } = useParams();
  const { ws } = useCurrentWorkspace();
  const nav = useNavigate();
  const qc = useQueryClient();
  const brand = useBrand(id);
  const [editing, setEditing] = useState(false);
  const del = useMutation({ mutationFn: () => api(`/workspaces/${ws!.id}/brands/${id}`, { method: "DELETE" }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["brands", ws?.id] }); nav("/brands"); } });
  if (brand.isLoading) return <div className="grid place-items-center py-20"><Spinner /></div>;
  if (!brand.data) return <Card><Empty icon={<Users className="size-6" />} title="Brand not found">It may have been deleted. <Link to="/brands" className="text-brand-600">Back to brands</Link></Empty></Card>;
  const b = brand.data, canEdit = atLeast(ws?.role, "editor"), manage = atLeast(ws?.role, "manager");
  return (
    <>
      <PageHeader title={b.name} description={b.website ? b.website.replace(/^https?:\/\//, "") : "No website yet"}
        actions={manage && <div className="flex gap-2"><Button variant="secondary" onClick={() => setEditing(true)}><Pencil className="size-4" />Edit</Button><Button variant="danger" loading={del.isPending} onClick={() => confirm(`Delete ${b.name}, its competitors and all their research?`) && del.mutate()}><Trash2 className="size-4" />Delete</Button></div>} />
      <ErrorNote error={del.error} />
      <KnowledgeProfile brandId={b.id} website={b.website} canEdit={canEdit} />
      <Competitors brandId={b.id} canEdit={canEdit} />
      <BrandGuidelines brandId={b.id} canEdit={manage} />
      <div className="mt-6"><h2 className="mb-2 font-medium">Notes &amp; references</h2><NotesPanel entityType="brand" entityId={b.id} /></div>
      {editing && <BrandFormModal brand={b} onClose={() => setEditing(false)} onSaved={() => setEditing(false)} />}
    </>
  );
}
