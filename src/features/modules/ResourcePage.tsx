import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ArrowDownWideNarrow, ArrowUpWideNarrow, Pencil, Plus, Trash2 } from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, Card, DownloadButton, Empty, ErrorNote, Modal, PageHeader, SearchField, Select, Spinner } from "../../components/ui";
import { api, ApiError } from "../../services/api";
import { useBrands } from "../brands/hooks";
import { atLeast, useCurrentWorkspace, type Role } from "../workspace/hooks";
import { FieldView, toLocalInput, type FieldDef, type Form } from "./fields";
import { Discussion } from "../collab/Discussion";
import { LinkedRecords, Versions } from "./links";
import { type LinkType, type Page } from "./hooks";

export type Item = { id: string; [k: string]: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
export type Ctx = { patch: (item: Item, p: Record<string, unknown>) => void; open: (item: Item) => void; refresh: () => void; canWrite: boolean };
export type FilterDef = { key: string; label: string; options?: [string, string][]; brand?: boolean };

export type Config = {
  title: string; description: string; singular: string; path: string; link: LinkType;
  fields: FieldDef[]; defaults: Form; filters: FilterDef[]; sorts: [string, string][]; defaultSort: string; sortOrder?: "asc" | "desc";
  writeRole: Role; versioned?: boolean; emptyHint: string;
  card: (item: Item, ctx: Ctx) => ReactNode;
  actions?: (item: Item, ctx: Ctx) => ReactNode;
  editorExtra?: (item: Item, ctx: { refresh: () => void; canWrite: boolean }) => ReactNode;
  scopes?: { label: string; params: Record<string, string> }[];
  group?: (items: Item[]) => { title: string; items: Item[] }[];
  pageSize?: number;
  emptyTitle?: string; emptyIcon?: ReactNode; emptyChips?: string[]; emptySecondary?: string; // empty-state extras; the secondary button opens the same editor
};

const toForm = (cfg: Config, item?: Item): Form => {
  const f: Form = { ...cfg.defaults };
  if (!item) return f;
  for (const d of cfg.fields) { const v = item[d.key]; f[d.key] = d.type === "datetime" ? toLocalInput(v) : v ?? cfg.defaults[d.key] ?? ""; }
  if (item.brand_id !== undefined) f.brand_id = item.brand_id ?? "";
  return f;
};
const toBody = (cfg: Config, f: Form) => {
  const b: Record<string, unknown> = {};
  for (const d of cfg.fields) {
    let v = f[d.key];
    if (d.type === "datetime") v = v ? new Date(v).toISOString() : null;
    else if (["date", "brand", "competitor", "member", "media"].includes(d.type)) v = v || null;
    else if (d.type === "urls") v = (v ?? []).map((u: string) => u.trim()).filter(Boolean);
    else if (d.type === "goals") v = (v ?? []).filter((g: { metric: string }) => g.metric.trim());
    b[d.key] = v;
  }
  return b;
};
const fieldErrors = (e: unknown) => (e instanceof ApiError && e.fields ? Object.entries(e.fields).map(([k, m]) => `${k}: ${m}`) : []);

function Editor({ cfg, item, base, canWrite, onClose, onSaved }: { cfg: Config; item?: Item; base: string; canWrite: boolean; onClose: () => void; onSaved: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState<Form>(() => toForm(cfg, item));
  const [saved, setSaved] = useState<Item | undefined>(item);
  const set = (k: string, v: unknown) => setForm((s) => ({ ...s, [k]: v }));
  const save = useMutation({
    mutationFn: () => (saved ? api<Item>(`${base}/${saved.id}`, { method: "PATCH", json: toBody(cfg, form) }) : api<Item>(base, { method: "POST", json: toBody(cfg, form) })),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: [cfg.path] }); setSaved(r); onSaved(); },
  });
  const refreshSaved = async () => { const r = await api<Item>(`${base}/${saved!.id}`); setSaved(r); setForm(toForm(cfg, r)); qc.invalidateQueries({ queryKey: [cfg.path] }); };
  return (
    <Modal wide title={saved ? (canWrite ? `Edit ${cfg.singular}` : cfg.singular[0].toUpperCase() + cfg.singular.slice(1)) : `New ${cfg.singular}`} onClose={onClose}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <fieldset disabled={!canWrite} className="grid gap-4 sm:grid-cols-2">{cfg.fields.map((d) => <FieldView key={d.key} def={d} form={form} set={set} />)}</fieldset>
        <ErrorNote error={save.error} />
        {fieldErrors(save.error).length > 0 && <ul className="list-disc pl-5 text-sm text-danger">{fieldErrors(save.error).map((m) => <li key={m}>{m}</li>)}</ul>}
        {canWrite && (
          <div className="flex items-center justify-between gap-2 border-t border-divider pt-4">
            <span role="status" className="text-sm text-success">{save.isSuccess && !save.isPending ? "Saved" : ""}</span>
            <div className="flex gap-2"><Button type="button" variant="secondary" onClick={onClose}>Close</Button><Button type="submit" loading={save.isPending}>{saved ? "Save changes" : `Create ${cfg.singular}`}</Button></div>
          </div>
        )}
      </form>
      {saved ? (
        <div className="mt-5 space-y-4">
          {cfg.editorExtra?.(saved, { refresh: refreshSaved, canWrite })}
          <Discussion type={cfg.link} id={saved.id} />
          <LinkedRecords type={cfg.link} id={saved.id} />
          {cfg.versioned && <Versions path={cfg.path} id={saved.id} canEdit={canWrite} onRestored={refreshSaved} />}
        </div>
      ) : <p className="mt-4 text-sm text-ink-2">Save first, then link related records{cfg.versioned ? " and see version history" : ""}.</p>}
    </Modal>
  );
}

/** One reusable list + search + filters + sort + pagination + create/edit/delete screen. Every manual module is a `Config` for it. */
export function ResourcePage({ cfg }: { cfg: Config }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const [sp, setSp] = useSearchParams();
  const brands = useBrands();
  const canWrite = atLeast(ws, cfg.writeRole);
  const [q, setQ] = useState(""), [applied, setApplied] = useState("");
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sort, setSort] = useState(cfg.defaultSort), [order, setOrder] = useState(cfg.sortOrder ?? "desc");
  const [scope, setScope] = useState(0);
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<{ item?: Item } | null>(null);
  const base = `/workspaces/${ws?.id}/${cfg.path}`;
  const size = cfg.pageSize ?? 24;

  const params = useMemo(() => {
    const p = new URLSearchParams({ sort, order, page: String(page), page_size: String(cfg.group ? 100 : size) });
    if (applied) p.set("q", applied);
    Object.entries({ ...filters, ...(cfg.scopes?.[scope]?.params ?? {}) }).forEach(([k, v]) => v && p.set(k, v));
    return p.toString();
  }, [applied, filters, sort, order, page, scope, cfg, size]);
  const exportParams = useMemo(() => { const p = new URLSearchParams(params); p.delete("page"); p.delete("page_size"); return p.toString(); }, [params]); // downloads exactly what the filters show
  const list = useQuery({ queryKey: [cfg.path, ws?.id, params], queryFn: () => api<Page<Item>>(`${base}?${params}`), enabled: !!ws, placeholderData: keepPreviousData });

  // deep link from "linked records": /notes?open=<id>
  const openId = sp.get("open");
  useEffect(() => {
    if (!openId || !ws) return;
    api<Item>(`${base}/${openId}`).then((item) => setEditing({ item })).catch(() => {}).finally(() => { sp.delete("open"); setSp(sp, { replace: true }); });
  }, [openId, ws?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => qc.invalidateQueries({ queryKey: [cfg.path] });
  const patch = useMutation({ mutationFn: (v: { item: Item; p: Record<string, unknown> }) => api(`${base}/${v.item.id}`, { method: "PATCH", json: v.p }), onSuccess: refresh });
  const del = useMutation({ mutationFn: (item: Item) => api(`${base}/${item.id}`, { method: "DELETE" }), onSuccess: refresh });
  const ctx: Ctx = { patch: (item, p) => patch.mutate({ item, p }), open: (item) => setEditing({ item }), refresh, canWrite };
  const items = list.data?.items ?? [];
  const pages = Math.max(1, Math.ceil((list.data?.total ?? 0) / size));
  const active = !!applied || Object.values(filters).some(Boolean);
  const setF = (k: string, v: string) => { setFilters({ ...filters, [k]: v }); setPage(1); };

  const card = (it: Item) => (
    <li key={it.id}>
      <Card className="flex h-full flex-col p-4">
        <div className="min-w-0 flex-1">{cfg.card(it, ctx)}</div>
        <div className="mt-3 flex flex-wrap items-center gap-1 border-t border-divider pt-2">
          {cfg.actions?.(it, ctx)}
          <span className="flex-1" />
          <Button variant="ghost" aria-label={`${canWrite ? "Edit" : "Open"} ${it.title ?? it.name}`} onClick={() => setEditing({ item: it })}><Pencil className="size-4" aria-hidden /></Button>
          {canWrite && <Button variant="ghost" aria-label={`Delete ${it.title ?? it.name}`} loading={del.isPending && del.variables?.id === it.id} onClick={() => { if (confirm(`Delete this ${cfg.singular}? This can't be undone.`)) del.mutate(it); }}><Trash2 className="size-4 text-danger" aria-hidden /></Button>}
        </div>
      </Card>
    </li>
  );

  return (
    <>
      <PageHeader title={cfg.title} description={cfg.description} actions={<><DownloadButton label="Download Excel" path={`${base}/export?${exportParams}`} filename={`${cfg.path}.xlsx`} />{canWrite && <Button onClick={() => setEditing({})}><Plus className="size-4" aria-hidden />New {cfg.singular}</Button>}</>} />
      {cfg.scopes && <div role="group" aria-label="Scope" className="mb-3 flex w-fit gap-1 rounded-2xl bg-surface p-1 shadow-card">{cfg.scopes.map((s, i) => <button key={s.label} aria-pressed={scope === i} onClick={() => { setScope(i); setPage(1); }} className={clsx("min-h-10 rounded-xl px-4 text-sm font-semibold", scope === i ? "bg-accent-soft text-accent-ink" : "text-ink-2")}>{s.label}</button>)}</div>}
      <form role="search" className="mb-7 flex flex-wrap items-center gap-2.5 rounded-bar bg-surface p-3 shadow-card" onSubmit={(e) => { e.preventDefault(); setApplied(q.trim()); setPage(1); }}>
        <SearchField aria-label={`Search ${cfg.title}`} placeholder="Search…" className="basis-full sm:flex-[2_1_16rem] sm:basis-64" value={q} onChange={(e) => setQ(e.target.value)} />
        {cfg.filters.map((f) => (
          <Select key={f.key} aria-label={`Filter by ${f.label}`} className="min-w-0 max-w-44 flex-1 basis-32" value={filters[f.key] ?? ""} onChange={(e) => setF(f.key, e.target.value)}>
            <option value="">{f.label}</option>
            {f.brand ? brands.data?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>) : f.options?.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>))}
        <Select aria-label="Sort by" className="min-w-0 max-w-44 flex-1 basis-32" value={sort} onChange={(e) => setSort(e.target.value)}>{cfg.sorts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
        <Button type="button" variant="secondary" aria-label={`Order: ${order === "asc" ? "ascending" : "descending"}`} onClick={() => setOrder(order === "asc" ? "desc" : "asc")}>
          {order === "asc" ? <ArrowUpWideNarrow className="size-4" aria-hidden /> : <ArrowDownWideNarrow className="size-4" aria-hidden />}{order === "asc" ? "Asc" : "Desc"}</Button>
        <Button type="submit">Search</Button>
        {active && <Button type="button" variant="ghost" onClick={() => { setQ(""); setApplied(""); setFilters({}); setPage(1); }}>Clear</Button>}
      </form>
      <ErrorNote error={list.error ?? del.error ?? patch.error} />
      {list.isLoading ? <div className="grid place-items-center py-16"><Spinner /></div> : !items.length ? (
        <Card><Empty icon={active || !cfg.emptyIcon ? <Plus className="size-[18px]" /> : cfg.emptyIcon} title={active ? "Nothing matches" : cfg.emptyTitle ?? `No ${cfg.title.toLowerCase()} yet`}
          actions={!active && canWrite && <><Button onClick={() => setEditing({})}><Plus className="size-4" aria-hidden />New {cfg.singular}</Button>{cfg.emptySecondary && <Button variant="secondary" onClick={() => setEditing({})}>{cfg.emptySecondary}</Button>}</>}
          chips={active ? undefined : cfg.emptyChips}>{active ? "Try a different search or clear the filters." : cfg.emptyHint}</Empty></Card>
      ) : cfg.group ? (
        <div className="space-y-6">{cfg.group(items).filter((g) => g.items.length).map((g) => <section key={g.title} aria-label={g.title}><h2 className="mb-2 font-display font-bold">{g.title} <span className="text-sm font-normal text-ink-2">({g.items.length})</span></h2><ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{g.items.map(card)}</ul></section>)}</div>
      ) : (<>
        <ul className={clsx("grid gap-3 md:grid-cols-2 xl:grid-cols-3", list.isPlaceholderData && "opacity-60")}>{items.map(card)}</ul>
        {pages > 1 && <div className="mt-4 flex items-center justify-between text-sm text-ink-2"><span>Page {page} of {pages} · {list.data?.total} total</span><span className="flex gap-2"><Button variant="secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button><Button variant="secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button></span></div>}
      </>)}
      {editing && <Editor key={editing.item?.id ?? "new"} cfg={cfg} item={editing.item} base={base} canWrite={canWrite} onClose={() => setEditing(null)} onSaved={refresh} />}
    </>
  );
}
