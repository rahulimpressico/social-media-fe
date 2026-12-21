import { useQuery } from "@tanstack/react-query";
import { api } from "../../services/api";
import { useCurrentWorkspace } from "../workspace/hooks";

export type Brand = { id: string; name: string; website: string; industry: string; description: string; competitor_count: number; profile_status: "empty" | "extracted" | "edited" };
export type ProfileData = {
  business_description: string; industry: string; products_services: string[]; target_audience: string[]; brand_positioning: string;
  value_propositions: string[]; key_messaging: string[]; tone_of_voice: string; content_themes: string[]; blog_topics: string[]; landing_page_notes: string[];
};
export type Profile = { data: ProfileData; edited_fields: string[]; sources: { url: string; fetched_at: string }[]; status: Brand["profile_status"]; extracted_at: string | null; skipped_urls: string[] };
export type Platform = "instagram" | "facebook" | "linkedin" | "youtube" | "tiktok";
export type Competitor = { id: string; brand_id: string; name: string; website: string; industry: string; description: string; research_status: string; last_researched_at: string | null; profiles: { id: string; platform: Platform; handle: string; canonical_url: string }[] };

export function useBrands() {
  const { ws } = useCurrentWorkspace();
  return useQuery({ queryKey: ["brands", ws?.id], queryFn: () => api<Brand[]>(`/workspaces/${ws!.id}/brands`), enabled: !!ws });
}
export function useBrand(id: string | undefined) {
  const { ws } = useCurrentWorkspace();
  return useQuery({ queryKey: ["brand", ws?.id, id], queryFn: () => api<Brand>(`/workspaces/${ws!.id}/brands/${id}`), enabled: !!ws && !!id });
}
export function useProfile(id: string | undefined) {
  const { ws } = useCurrentWorkspace();
  return useQuery({ queryKey: ["profile", ws?.id, id], queryFn: () => api<Profile>(`/workspaces/${ws!.id}/brands/${id}/profile`), enabled: !!ws && !!id });
}
export function useCompetitors(brandId: string | undefined) {
  const { ws } = useCurrentWorkspace();
  return useQuery({ queryKey: ["competitors", ws?.id, brandId], queryFn: () => api<Competitor[]>(`/workspaces/${ws!.id}/brands/${brandId}/competitors`), enabled: !!ws && !!brandId });
}
