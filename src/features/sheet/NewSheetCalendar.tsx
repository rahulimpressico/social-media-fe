import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, ErrorNote, Field, Input, Modal, Select } from "../../components/ui";
import { api } from "../../services/api";
import { useBrands } from "../brands/hooks";
import { useCurrentWorkspace } from "../workspace/hooks";

/** Create a spreadsheet calendar from a column template, or blank and fill it by importing an Excel file. */
export function NewSheetCalendar({ onClose }: { onClose: () => void }) {
  const { ws } = useCurrentWorkspace();
  const brands = useBrands();
  const qc = useQueryClient();
  const nav = useNavigate();
  const tpl = useQuery({ queryKey: ["sheet-templates", ws?.id], queryFn: () => api<{ id: string; label: string; columns: string[] }[]>(`/workspaces/${ws!.id}/sheet-templates`), enabled: !!ws });
  const [f, setF] = useState({ name: "", brand_id: "", template: "instagram" });
  const create = useMutation({
    mutationFn: () => api<{ id: string }>(`/workspaces/${ws!.id}/sheet-calendars`, { method: "POST", json: { name: f.name, brand_id: f.brand_id || null, template: f.template } }),
    onSuccess: (c) => { qc.invalidateQueries({ queryKey: ["calendars"] }); nav(`/calendar/${c.id}`, { state: { import: f.template === "none" } }); },
  });
  const cur = tpl.data?.find((t) => t.id === f.template);
  return (
    <Modal title="New spreadsheet calendar" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); create.mutate(); }}>
        <Field label="Calendar name"><Input required autoFocus maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. Dr Account, January 2027" /></Field>
        <Field label="Brand"><Select value={f.brand_id} onChange={(e) => setF({ ...f, brand_id: e.target.value })}><option value="">No brand</option>{brands.data?.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        <Field label="Start from"><Select value={f.template} onChange={(e) => setF({ ...f, template: e.target.value })}>{tpl.data?.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}<option value="none">An Excel file (blank, then import)</option></Select></Field>
        <p className="text-xs text-ink-2">{f.template === "none" ? "Creates an empty calendar and opens the Excel import. Worksheets and columns come from your file." : cur ? `Columns: ${cur.columns.join(" · ")}. You can rename, add, remove and reorder them any time.` : ""}</p>
        <ErrorNote error={create.error} />
        <div className="text-right"><Button type="submit" loading={create.isPending}>Create calendar</Button></div>
      </form>
    </Modal>
  );
}
