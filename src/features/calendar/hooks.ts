import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../services/api";
import { useCurrentWorkspace } from "../workspace/hooks";

export const PLATFORMS = ["instagram", "facebook", "linkedin", "youtube", "tiktok", "x", "pinterest", "other"] as const;
export const POST_TYPES = ["reel", "carousel", "image", "story", "video", "text"] as const;
export const STATUSES = ["draft", "in_production", "in_review", "approved", "planned", "done"] as const;
export type Platform = (typeof PLATFORMS)[number];
export type Status = (typeof STATUSES)[number];
export type Task = { id?: string; title: string; done: boolean };
export type Entry = {
  id: string; calendar_id: string; calendar_name: string; post_code: string; planned_date: string; day: string; post_type: (typeof POST_TYPES)[number];
  platforms: Platform[]; platform_times: Record<string, string>; hook: string; description: string; caption: string; hashtags: string; objective: string;
  creative_direction: string; media_ids: string[]; tasks: Task[]; status: Status; updated_at: string;
};
export type EntryDraft = Omit<Entry, "id" | "calendar_id" | "calendar_name" | "post_code" | "day" | "updated_at">;
export type Cal = {
  id: string; brand_id: string | null; brand_name: string; name: string; description: string; start_date: string | null; end_date: string | null; status: "draft" | "active" | "archived";
  notes: string; posting_rules: string; requires_approval: boolean; layout?: "classic" | "sheet"; entry_count: number; done_count: number; updated_at: string;
};

export const LABEL = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
export const entryLabel = (e: Pick<Entry, "hook" | "description" | "caption" | "post_code">) => e.hook || e.description.slice(0, 60) || e.caption.slice(0, 60) || e.post_code;
export const STATUS_DOT: Record<Status, string> = { draft: "bg-nav-icon", in_production: "bg-warn", in_review: "bg-li-wave", approved: "bg-pos", planned: "bg-accent", done: "bg-success" };
/** Local calendar date as YYYY-MM-DD (never via toISOString, which shifts the day in some timezones). */
export const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const parseYmd = (s: string) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
export const weekStart = (d: Date) => addDays(d, -((d.getDay() + 6) % 7)); // Monday

export function useCalendars() {
  const { ws } = useCurrentWorkspace();
  return useQuery({ queryKey: ["calendars", ws?.id], queryFn: () => api<Cal[]>(`/workspaces/${ws!.id}/calendars`), enabled: !!ws });
}
export function useCal(id: string | undefined) {
  const { ws } = useCurrentWorkspace();
  return useQuery({ queryKey: ["calendars", ws?.id, id], queryFn: () => api<Cal>(`/workspaces/${ws!.id}/calendars/${id}`), enabled: !!ws && !!id });
}
/** Every post of one calendar; views and filters work on this list client-side. */
export function useEntries(calendarId: string | undefined) {
  const { ws } = useCurrentWorkspace();
  return useQuery({ queryKey: ["entries", ws?.id, calendarId], queryFn: () => api<Entry[]>(`/workspaces/${ws!.id}/calendars/${calendarId}/entries`), enabled: !!ws && !!calendarId });
}
/** Posts across all of the workspace's calendars in a date range (Overview). */
export function useWorkspaceEntries(from: string, to: string) {
  const { ws } = useCurrentWorkspace();
  return useQuery({ queryKey: ["entries", ws?.id, "all", from, to], queryFn: () => api<Entry[]>(`/workspaces/${ws!.id}/calendar-entries?from=${from}&to=${to}`), enabled: !!ws });
}

/** Deletes a whole calendar (manager only) after a confirm; the caller decides where to go next. */
export function useDeleteCalendar(onDone?: () => void) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const m = useMutation({ mutationFn: (id: string) => api(`/workspaces/${ws!.id}/calendars/${id}`, { method: "DELETE" }), onSuccess: () => { qc.invalidateQueries({ queryKey: ["calendars"] }); onDone?.(); } });
  return { ...m, ask: (id: string, name: string) => { if (confirm(`Delete calendar “${name}” and everything in it? This cannot be undone.`)) m.mutate(id); } };
}
