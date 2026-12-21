import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";
import { api, ApiError } from "../../services/api";
import { useCurrentWorkspace } from "../workspace/hooks";

export const COL_TYPES = ["text", "long_text", "date", "time", "dropdown", "multi_select", "checkbox", "url", "number", "status", "person", "reference"] as const;
export type ColType = (typeof COL_TYPES)[number];
export const TYPE_LABEL: Record<ColType, string> = { text: "Text", long_text: "Long text", date: "Date", time: "Time", dropdown: "Dropdown", multi_select: "Multi-select", checkbox: "Checkbox", url: "URL", number: "Number", status: "Status", person: "Person / assignee", reference: "Reference / attachment" };
export type Validation = { min?: number; max?: number; max_length?: number; pattern?: string };
export type Col = { key: string; name: string; type: ColType; position: number; width: number; hidden: boolean; required: boolean; default_value: string; options: string[]; validation: Validation };
export type Val = string | number | boolean | string[] | null | undefined;
export type Row = { id: string; position: number; cells: Record<string, Val>; links: Record<string, string> };
export type SheetCfg = { date_col?: string | null; title_col?: string | null; status_col?: string | null; carry_date?: boolean; preamble?: string[][] };
export type Tab = { id: string; name: string; position: number; config: SheetCfg; row_count: number; columns: Col[] };
export type SheetCal = { id: string; name: string; brand_id: string | null; brand_name: string; layout: string; description: string; row_count: number };
export type SheetDoc = { calendar: SheetCal; sheets: Tab[] };
export type Op = { op: "set" | "add" | "delete"; id?: string; after?: string; position?: number; cells?: Record<string, Val>; links?: Record<string, string | null>; defaults?: boolean };

export const blank = (v: Val) => v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length) || (typeof v === "string" && !v.trim());
const URL_RE = /^(https?:\/\/|mailto:|www\.)\S+$/i;
export const isUrl = (s: string) => URL_RE.test(s.trim());
export const toText = (v: Val): string => (blank(v) ? "" : Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : String(v));

/** Mirrors the server's rules so cells can be flagged instantly; the server stays the authority on save. */
export function check(c: Col, v: Val): string | null {
  if (blank(v)) return null;
  const s = toText(v);
  if (c.type === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(s)) return "Invalid date";
  if (c.type === "time" && !/^\d{2}:\d{2}$/.test(s)) return "Invalid time";
  if (c.type === "number") { const n = Number(v); if (Number.isNaN(n)) return "Invalid number"; if (c.validation.min !== undefined && n < c.validation.min || c.validation.max !== undefined && n > c.validation.max) return "Out of range"; }
  if (c.type === "url" && !isUrl(s)) return "Invalid URL";
  if ((c.type === "dropdown" || c.type === "status") && c.options.length && !c.options.includes(s)) return "Not an allowed option";
  if (c.type === "multi_select" && c.options.length && Array.isArray(v) && v.some((x) => !c.options.includes(x))) return "Not an allowed option";
  if (c.validation.max_length && s.length > c.validation.max_length) return "Too long";
  if (c.validation.pattern) { try { if (!new RegExp(c.validation.pattern).test(s)) return "Wrong format"; } catch { /* bad pattern is rejected on save */ } }
  return null;
}

/** Text typed or pasted into a cell -> the value of the column's type (the server re-validates). */
export function parseInput(c: Col, t: string): Val {
  if (!t.trim()) return null;
  if (c.type === "checkbox") return /^(true|yes|y|1|x|✓)$/i.test(t.trim());
  if (c.type === "multi_select") return t.split(/[;,]/).map((x) => x.trim()).filter(Boolean);
  if (c.type === "number") { const n = Number(t.replace(/,/g, "")); return Number.isNaN(n) ? t : n; }
  if (c.type === "date") { const m = t.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/); if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`; }
  return t;
}

export function useSheet(calId: string | undefined) {
  const { ws } = useCurrentWorkspace();
  return useQuery({ queryKey: ["sheet", ws?.id, calId], queryFn: () => api<SheetDoc>(`/workspaces/${ws!.id}/calendars/${calId}/sheet`), enabled: !!ws && !!calId });
}
export function useRows(sheetId: string | undefined) {
  const { ws } = useCurrentWorkspace();
  return useQuery({ queryKey: ["sheet-rows", ws?.id, sheetId], queryFn: () => api<Row[]>(`/workspaces/${ws!.id}/sheets/${sheetId}/rows`), enabled: !!ws && !!sheetId });
}

export type Save = "idle" | "saving" | "saved" | "error";
const sortRows = (r: Row[]) => [...r].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id));
const uid = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`);

function applyLocal(rows: Row[], ops: Op[]): Row[] {
  let out = rows;
  for (const o of ops) {
    if (o.op === "delete") out = out.filter((r) => r.id !== o.id);
    else if (o.op === "set") out = out.map((r) => {
      if (r.id !== o.id) return r;
      const cells = { ...r.cells };
      for (const [k, v] of Object.entries(o.cells ?? {})) { if (blank(v)) delete cells[k]; else cells[k] = v; }
      const links = { ...r.links };
      for (const [k, v] of Object.entries(o.links ?? {})) { if (!v) delete links[k]; else links[k] = v; }
      return { ...r, cells, links };
    });
    else {
      const s = sortRows(out), i = o.after === "start" ? -1 : o.after && o.after !== "end" ? s.findIndex((r) => r.id === o.after) : s.length - 1;
      const lo = i < 0 ? 0 : s[i].position, hi = s[i + 1]?.position;
      const position = o.position ?? (hi === undefined ? lo + 1000 : Math.floor((lo + hi) / 2));
      out = [...out, { id: o.id!, position, cells: Object.fromEntries(Object.entries(o.cells ?? {}).filter(([, v]) => !blank(v))), links: {} }];
    }
  }
  return sortRows(out);
}

/** Optimistic, serialized saving with undo/redo. Every edit (typing, paste, add/delete row) goes through `run`. */
export function useRowEditor(sheetId: string | undefined) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const key = ["sheet-rows", ws?.id, sheetId];
  const [save, setSave] = useState<Save>("idle");
  const [error, setError] = useState("");
  const chain = useRef<Promise<unknown>>(Promise.resolve());
  const pending = useRef(0);
  const undo = useRef<{ fwd: Op[]; inv: Op[] }[]>([]);
  const redo = useRef<{ fwd: Op[]; inv: Op[] }[]>([]);
  const [, bump] = useState(0);

  const send = useCallback((ops: Op[]) => {
    pending.current++;
    setSave("saving");
    const job = chain.current.then(async () => {
      const r = await api<{ rows: Row[]; deleted: string[] }>(`/workspaces/${ws!.id}/sheets/${sheetId}/ops`, { method: "POST", json: { ops } });
      const byId = new Map(r.rows.map((x) => [x.id, x]));
      qc.setQueryData<Row[]>(key, (old) => sortRows((old ?? []).map((x) => byId.get(x.id) ?? x)));
      qc.invalidateQueries({ queryKey: ["sheet", ws?.id] });
    }).catch((e) => {
      setError(e instanceof ApiError ? e.message : "Couldn't save");
      qc.invalidateQueries({ queryKey: key }); // roll the optimistic change back to what the server has
      throw e;
    }).finally(() => { pending.current--; setSave((s) => (pending.current ? "saving" : s === "saving" ? "saved" : s)); });
    chain.current = job.catch(() => undefined);
    return job.then(() => { setSave("saved"); setError(""); }, () => setSave("error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ws?.id, sheetId]);

  const inverse = (ops: Op[]): Op[] => {
    const rs = new Map((qc.getQueryData<Row[]>(key) ?? []).map((r) => [r.id, r]));
    return [...ops].reverse().map((o): Op => {
      if (o.op === "add") return { op: "delete", id: o.id };
      const r = rs.get(o.id!);
      if (o.op === "delete") return { op: "add", id: o.id, position: r?.position, cells: r?.cells ?? {}, links: r?.links ?? {}, defaults: false };
      const before: Record<string, Val> = {};
      for (const k of Object.keys(o.cells ?? {})) before[k] = r?.cells[k] ?? null;
      return { op: "set", id: o.id, cells: before, links: Object.fromEntries(Object.keys(o.links ?? {}).map((k) => [k, r?.links[k] ?? null])) };
    });
  };
  const run = useCallback((ops: Op[]) => {
    const withIds = ops.map((o) => (o.op === "add" && !o.id ? { ...o, id: uid() } : o));
    const inv = inverse(withIds);
    qc.setQueryData<Row[]>(key, (old) => applyLocal(old ?? [], withIds));
    undo.current.push({ fwd: withIds, inv });
    redo.current = [];
    bump((n) => n + 1);
    return send(withIds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [send]);
  const step = (from: typeof undo, to: typeof undo, dir: "inv" | "fwd") => {
    const e = from.current.pop();
    if (!e) return;
    to.current.push(e);
    const ops = dir === "inv" ? e.inv : e.fwd;
    qc.setQueryData<Row[]>(key, (old) => applyLocal(old ?? [], ops));
    bump((n) => n + 1);
    send(ops);
  };
  return { run, save, error, canUndo: undo.current.length > 0, canRedo: redo.current.length > 0, undo: () => step(undo, redo, "inv"), redo: () => step(redo, undo, "fwd"), retry: () => qc.invalidateQueries({ queryKey: key }) };
}
