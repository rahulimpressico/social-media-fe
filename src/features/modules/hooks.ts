import { useQuery } from "@tanstack/react-query";
import { api } from "../../services/api";
import { useCurrentWorkspace } from "../workspace/hooks";

export type Member = { id: string; user_id: string; role: string; email: string; full_name: string };
export function useMembers() {
  const { ws } = useCurrentWorkspace();
  return useQuery({ queryKey: ["members", ws?.id], queryFn: () => api<Member[]>(`/workspaces/${ws!.id}/members`), enabled: !!ws });
}

export type Page<T> = { total: number; page: number; page_size: number; items: T[] };
export type LinkType = "note" | "reference" | "strategy" | "idea" | "task" | "campaign" | "research" | "brand" | "competitor" | "calendar" | "entry" | "media";
export const LINK_TYPES: [LinkType, string][] = [["reference", "Reference"], ["idea", "Idea"], ["strategy", "Strategy"], ["campaign", "Campaign"], ["entry", "Calendar post"], ["calendar", "Calendar"], ["task", "Task"], ["note", "Note"], ["research", "Research"], ["brand", "Brand"], ["competitor", "Competitor"]];
export const cap = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
export const PLATFORMS = ["instagram", "facebook", "linkedin", "youtube", "tiktok", "x", "pinterest", "other"];
