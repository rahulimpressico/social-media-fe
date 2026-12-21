import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Building2, Globe, Plus, Users } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Button, Card, DownloadButton, Empty, ErrorNote, Field, Input, Modal, PageHeader, Spinner, StatusBadge } from "../../components/ui";
import { api } from "../../services/api";
import { atLeast, useCurrentWorkspace } from "../workspace/hooks";
import { useBrands, type Brand } from "./hooks";

const schema = z.object({ name: z.string().trim().min(1, "Enter a brand name").max(120), website: z.string().trim().max(500), industry: z.string().trim().max(120) });
export type BrandForm = z.infer<typeof schema>;

export function BrandFormModal({ brand, onClose, onSaved }: { brand?: Brand; onClose: () => void; onSaved: (b: Brand) => void }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const { register, handleSubmit, formState: { errors } } = useForm<BrandForm>({ resolver: zodResolver(schema), defaultValues: { name: brand?.name ?? "", website: brand?.website ?? "", industry: brand?.industry ?? "" } });
  const m = useMutation({
    mutationFn: (v: BrandForm) => brand ? api<Brand>(`/workspaces/${ws!.id}/brands/${brand.id}`, { method: "PATCH", json: v }) : api<Brand>(`/workspaces/${ws!.id}/brands`, { method: "POST", json: v }),
    onSuccess: (b) => { qc.invalidateQueries({ queryKey: ["brands", ws?.id] }); qc.invalidateQueries({ queryKey: ["brand", ws?.id, b.id] }); onSaved(b); },
  });
  return (
    <Modal title={brand ? "Edit brand" : "New brand"} onClose={onClose}>
      <form onSubmit={handleSubmit((v) => m.mutate(v))} className="space-y-4" noValidate>
        <ErrorNote error={m.error} />
        <Field label="Brand name" error={errors.name?.message}><Input autoFocus {...register("name")} placeholder="My Business" /></Field>
        <Field label="Website" error={errors.website?.message}><Input {...register("website")} placeholder="mybusiness.com" /></Field>
        <Field label="Industry (optional)" error={errors.industry?.message}><Input {...register("industry")} placeholder="e.g. Fitness equipment" /></Field>
        <p className="text-xs text-zinc-500">Your website is read (respecting robots.txt) to build the brand's knowledge profile. Nothing is posted anywhere.</p>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={m.isPending}>{brand ? "Save" : "Create brand"}</Button></div>
      </form>
    </Modal>
  );
}

export function BrandsPage() {
  const { ws } = useCurrentWorkspace();
  const nav = useNavigate();
  const brands = useBrands();
  const [open, setOpen] = useState(false);
  const canCreate = atLeast(ws?.role, "manager");
  return (
    <>
      <PageHeader title="My brands" description="Each brand has a website-based knowledge profile and its own set of competitors."
        actions={<div className="flex flex-wrap gap-2"><DownloadButton label="Download Excel" path={`/workspaces/${ws?.id}/brands/export`} filename="brands.xlsx" />{canCreate && <Button onClick={() => setOpen(true)}><Plus className="size-4" />New brand</Button>}</div>} />
      {brands.isLoading ? <div className="grid place-items-center py-16"><Spinner /></div>
        : !brands.data?.length ? <Card><Empty icon={<Building2 className="size-5" />} title="No brands yet">{canCreate ? "Create your first brand, add its website, then add the competitors you want to study." : "Ask a Social Media Manager or admin to create a brand."}</Empty>{canCreate && <div className="flex justify-center pb-8"><Button onClick={() => setOpen(true)}><Plus className="size-4" />Create brand</Button></div>}</Card>
        : <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{brands.data.map((b) => (
          <li key={b.id}><Link to={`/brands/${b.id}`} className="block h-full rounded-xl border border-zinc-200 bg-white p-4 shadow-xs transition hover:border-zinc-300 hover:shadow-sm">
            <div className="flex items-start justify-between gap-2"><h2 className="truncate font-semibold">{b.name}</h2><StatusBadge status={b.profile_status === "empty" ? "draft" : "connected"} /></div>
            <p className="mt-1 flex items-center gap-1.5 truncate text-sm text-zinc-500"><Globe className="size-3.5 shrink-0" />{b.website || "No website yet"}</p>
            <p className="mt-3 flex items-center gap-1.5 text-sm text-zinc-600"><Users className="size-4 text-zinc-400" />{b.competitor_count} competitor{b.competitor_count === 1 ? "" : "s"}</p>
            <p className="mt-1 text-xs text-zinc-400">{b.profile_status === "empty" ? "Knowledge profile not built" : b.profile_status === "edited" ? "Knowledge profile (edited)" : "Knowledge profile ready"}</p>
          </Link></li>))}</ul>}
      {open && <BrandFormModal onClose={() => setOpen(false)} onSaved={(b) => nav(`/brands/${b.id}`)} />}
    </>
  );
}
