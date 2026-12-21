import { useQuery } from "@tanstack/react-query";
import { api } from "../../services/api";
import { useCurrentWorkspace } from "../workspace/hooks";

export type Tier = "free" | "paid";
export type ProviderInfo = { id: string; label: string; free_tier: boolean; default_model: string; key_url: string };
type KeyInfo = { provider: string; model: string } | null;
/** `free` is the workspace's shared key; `my_paid` is the signed-in user's own private key. */
export type AiSettings = { providers: ProviderInfo[]; free: KeyInfo; my_paid: KeyInfo; server_default: boolean };
export type AgentInfo = { id: string; label: string; description: string; tier: Tier; soon?: boolean; live?: boolean };

export function useAiSettings() {
  const { ws } = useCurrentWorkspace();
  return useQuery({ queryKey: ["ai-settings", ws?.id], queryFn: () => api<AiSettings>(`/workspaces/${ws!.id}/ai/settings`), enabled: !!ws });
}
export function useAgents() {
  const { ws } = useCurrentWorkspace();
  return useQuery({ queryKey: ["ai-agents", ws?.id], queryFn: () => api<AgentInfo[]>(`/workspaces/${ws!.id}/ai/agents`), enabled: !!ws, staleTime: Infinity });
}
