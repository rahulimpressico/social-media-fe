import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Film, FolderPlus, ImageIcon, Search, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Button, Card, Empty, ErrorNote, Input, Modal, PageHeader, Select, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { useBrands } from "../brands/hooks";
import { NotesPanel } from "../notes/NotesPanel";
import { atLeast, useCurrentWorkspace } from "../workspace/hooks";
import { fmtSize, isVideo, useFolders, useMedia, type Asset } from "./hooks";

export function Thumb({ a, className }: { a: Asset; className?: string }) {
  return isVideo(a)
    ? <video src={a.url} muted preload="metadata" className={clsx("bg-surface-soft object-cover", className)} />
    : <img src={a.url} alt={a.filename} loading="lazy" className={clsx("bg-zinc-100 object-cover", className)} />;
}

/** Filterable asset grid used by the Media Library and by the post editor's picker. */
export function MediaBrowser({ selected, onToggle, onOpen }: { selected?: string[]; onToggle?: (a: Asset) => void; onOpen?: (a: Asset) => void }) {
  const brands = useBrands();
  const folders = useFolders();
  const [f, setF] = useState({ q: "", folder_id: "", brand_id: "", kind: "" });
  const [page, setPage] = useState(0);
  const media = useMedia(f, page);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => { setF({ ...f, [k]: e.target.value }); setPage(0); };
  const pages = Math.ceil((media.data?.total ?? 0) / 40);
  return (
    <>
      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-48 flex-1"><Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-zinc-400" /><Input aria-label="Search media" placeholder="Search name or tag" value={f.q} onChange={set("q")} className="pl-8" /></div>
        <Select aria-label="Folder" value={f.folder_id} onChange={set("folder_id")} className="w-40"><option value="">All folders</option>{folders.data?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
        <Select aria-label="Brand" value={f.brand_id} onChange={set("brand_id")} className="w-40"><option value="">All brands</option>{brands.data?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
        <Select aria-label="Type" value={f.kind} onChange={set("kind")} className="w-32"><option value="">All types</option><option value="image">Images</option><option value="video">Videos</option></Select>
      </div>
      {media.isLoading ? <div className="grid place-items-center py-16"><Spinner /></div>
        : !media.data?.items.length ? <Card><Empty icon={<ImageIcon className="size-6" />} title={Object.values(f).some(Boolean) ? "No files match" : "No media yet"}>{Object.values(f).some(Boolean) ? "Try a different search or filter." : "Upload images and videos to reuse them across posts."}</Empty></Card>
        : <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">{media.data.items.map((a) => {
          const sel = selected?.includes(a.id);
          return (
            <li key={a.id}>
              <button onClick={() => (onToggle ? onToggle(a) : onOpen?.(a))} aria-pressed={onToggle ? !!sel : undefined} className={clsx("group block w-full overflow-hidden rounded-lg border bg-white text-left shadow-xs transition", sel ? "border-brand-500 ring-2 ring-brand-100" : "border-zinc-200 hover:border-zinc-300")}>
                <div className="relative"><Thumb a={a} className="aspect-square w-full" />{isVideo(a) && <Film className="absolute right-2 top-2 size-4 text-white drop-shadow" />}</div>
                <div className="px-2.5 py-2"><p className="truncate text-[13px] font-medium">{a.filename}</p><p className="text-xs text-zinc-500">{fmtSize(a.size)}</p></div>
              </button>
            </li>);
        })}</ul>}
      {pages > 1 && <div className="mt-4 flex items-center justify-center gap-3 text-sm"><Button variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button><span className="text-zinc-500">Page {page + 1} of {pages}</span><Button variant="secondary" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button></div>}
    </>
  );
}

function AssetDialog({ asset, onClose }: { asset: Asset; onClose: () => void }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const folders = useFolders();
  const brands = useBrands();
  const [tags, setTags] = useState(asset.tags.join(", "));
  const [folder, setFolder] = useState(asset.folder_id ?? "");
  const [brand, setBrand] = useState(asset.brand_id ?? "");
  const done = () => { qc.invalidateQueries({ queryKey: ["media", ws?.id] }); onClose(); };
  const save = useMutation({ mutationFn: () => api(`/workspaces/${ws!.id}/media/${asset.id}`, { method: "PATCH", json: { tags: tags.split(",").map((t) => t.trim()).filter(Boolean), folder_id: folder || null, clear_folder: !folder, brand_id: brand || null, clear_brand: !brand } }), onSuccess: done });
  const del = useMutation({ mutationFn: () => api(`/workspaces/${ws!.id}/media/${asset.id}`, { method: "DELETE" }), onSuccess: done });
  return (
    <Modal title={asset.filename} onClose={onClose}>
      <div className="space-y-4">
        {isVideo(asset) ? <video src={asset.url} controls className="max-h-72 w-full rounded-md bg-black" /> : <img src={asset.url} alt={asset.filename} className="max-h-72 w-full rounded-md bg-zinc-100 object-contain" />}
        <a href={asset.url} download={asset.filename} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-border-soft bg-surface px-4 text-sm font-semibold text-ink hover:bg-surface-soft sm:h-10">Download file</a>
        <NotesPanel entityType="media" entityId={asset.id} />
        <ErrorNote error={save.error ?? del.error} />
        {atLeast(ws?.role, "editor") && <>
          <label className="block space-y-1.5"><span className="text-[13px] font-medium text-zinc-700">Tags (comma separated)</span><Input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="summer, product, promo" /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1.5"><span className="text-[13px] font-medium text-zinc-700">Folder</span><Select value={folder} onChange={(e) => setFolder(e.target.value)}><option value="">None</option>{folders.data?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></label>
            <label className="block space-y-1.5"><span className="text-[13px] font-medium text-zinc-700">Brand</span><Select value={brand} onChange={(e) => setBrand(e.target.value)}><option value="">None</option>{brands.data?.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select></label>
          </div>
          <div className="flex justify-between"><Button variant="danger" loading={del.isPending} onClick={() => confirm("Delete this file permanently?") && del.mutate()}><Trash2 className="size-4" />Delete</Button><Button loading={save.isPending} onClick={() => save.mutate()}>Save</Button></div>
        </>}
      </div>
    </Modal>
  );
}

export function MediaPage() {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState<Asset | null>(null);
  const [folderName, setFolderName] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const folders = useFolders();
  const canWrite = atLeast(ws?.role, "editor");
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      const errs: string[] = [];
      for (const file of files) {
        const fd = new FormData(); fd.append("file", file);
        try { await api(`/workspaces/${ws!.id}/media`, { method: "POST", body: fd }); } catch (e) { errs.push(`${file.name}: ${(e as Error).message}`); }
      }
      setErrors(errs);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["media", ws?.id] }),
  });
  const addFolder = useMutation({ mutationFn: (name: string) => api(`/workspaces/${ws!.id}/media/folders`, { method: "POST", json: { name } }), onSuccess: () => { setFolderName(null); qc.invalidateQueries({ queryKey: ["folders", ws?.id] }); } });
  const delFolder = useMutation({ mutationFn: (id: string) => api(`/workspaces/${ws!.id}/media/folders/${id}`, { method: "DELETE" }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["folders", ws?.id] }); qc.invalidateQueries({ queryKey: ["media", ws?.id] }); } });
  return (
    <>
      <PageHeader title="Uploads" description="Upload screenshots, images and videos for research (images up to 10 MB, videos 200 MB): JPEG, PNG, GIF, WebP, MP4, MOV."
        actions={canWrite && <div className="flex gap-2">
          <Button variant="secondary" onClick={() => setFolderName("")}><FolderPlus className="size-4" />New folder</Button>
          <Button loading={upload.isPending} onClick={() => fileRef.current?.click()}><Upload className="size-4" />Upload</Button>
          <input ref={fileRef} type="file" multiple hidden accept="image/jpeg,image/png,image/gif,image/webp,video/mp4,video/quicktime" onChange={(e) => { if (e.target.files?.length) upload.mutate([...e.target.files]); e.target.value = ""; }} />
        </div>} />
      {errors.length > 0 && <div role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{errors.map((e) => <p key={e}>{e}</p>)}</div>}
      <ErrorNote error={addFolder.error ?? delFolder.error} />
      {!!folders.data?.length && canWrite && <ul className="mb-4 flex flex-wrap gap-2">{folders.data.map((f) => <li key={f.id} className="flex items-center gap-1 rounded-full border border-zinc-200 bg-white py-1 pl-3 pr-1.5 text-sm">{f.name}<button aria-label={`Delete folder ${f.name}`} onClick={() => confirm(`Delete folder ${f.name}? Files inside are kept.`) && delFolder.mutate(f.id)} className="rounded-full p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-600"><Trash2 className="size-3.5" /></button></li>)}</ul>}
      <MediaBrowser onOpen={setOpen} />
      {open && <AssetDialog key={open.id} asset={open} onClose={() => setOpen(null)} />}
      {folderName !== null && <Modal title="New folder" onClose={() => setFolderName(null)}><form onSubmit={(e) => { e.preventDefault(); if (folderName.trim()) addFolder.mutate(folderName.trim()); }} className="space-y-4"><ErrorNote error={addFolder.error} /><Input autoFocus aria-label="Folder name" placeholder="Folder name" value={folderName} onChange={(e) => setFolderName(e.target.value)} /><Button type="submit" loading={addFolder.isPending}>Create folder</Button></form></Modal>}
    </>
  );
}
