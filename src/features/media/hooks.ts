import { useQueries, useQuery } from "@tanstack/react-query";
import { api } from "../../services/api";
import { useCurrentWorkspace } from "../workspace/hooks";

export type Asset = { id: string; filename: string; mime: string; size: number; tags: string[]; folder_id: string | null; brand_id: string | null; url: string; created_at: string };
export type Folder = { id: string; name: string };

export function useMedia(p: { q: string; folder_id: string; brand_id: string; kind: string }, page: number, limit = 40) {
  const { ws } = useCurrentWorkspace();
  const qs = new URLSearchParams({ ...Object.fromEntries(Object.entries(p).filter(([, v]) => v)), limit: String(limit), offset: String(page * limit) }).toString();
  return useQuery({ queryKey: ["media", ws?.id, qs], queryFn: () => api<{ total: number; items: Asset[] }>(`/workspaces/${ws!.id}/media?${qs}`), enabled: !!ws, placeholderData: (prev) => prev });
}
export function useFolders() {
  const { ws } = useCurrentWorkspace();
  return useQuery({ queryKey: ["folders", ws?.id], queryFn: () => api<Folder[]>(`/workspaces/${ws!.id}/media/folders`), enabled: !!ws });
}
export const isVideo = (a: { mime: string }) => a.mime.startsWith("video/");
export const fmtSize = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);

/** Resolve asset objects (for thumbnails) from ids, e.g. media already attached to a post. */
export function useAssets(ids: string[]) {
  const { ws } = useCurrentWorkspace();
  const rs = useQueries({ queries: ids.map((id) => ({ queryKey: ["asset", ws?.id, id], queryFn: () => api<Asset>(`/workspaces/${ws!.id}/media/${id}`), enabled: !!ws, staleTime: 30 * 60_000 })) });
  return Object.fromEntries(rs.flatMap((r, i) => (r.data ? [[ids[i], r.data]] : []))) as Record<string, Asset>;
}
