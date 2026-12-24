import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../services/api";
import { useAuth, useWorkspaceStore } from "../../store/auth";

export type Role = "owner" | "admin" | "manager" | "team_lead" | "editor" | "viewer";
export type Workspace = { id: string; name: string; slug: string; timezone: string; role: string; perms?: Set<string> };

export const ROLE_LABEL: Record<Role, string> = { owner: "Workspace Owner", admin: "Admin", manager: "Manager", team_lead: "Team Lead", editor: "User / Employee", viewer: "Viewer" };

export function useWorkspaces() {
  const uid = useAuth((s) => s.user?.id);
  return useQuery({ queryKey: ["workspaces", uid], queryFn: () => api<Workspace[]>("/workspaces"), enabled: !!uid });
}

export type Me = { role: string; role_name: string; admin: boolean; permissions: string[]; brand_ids: string[] | null };
const useMe = (wid?: string) => useQuery({ queryKey: ["me-access", wid], queryFn: () => api<Me>(`/workspaces/${wid}/access/me`), enabled: !!wid, staleTime: 30_000 });

/** The active workspace: the persisted choice if the user still belongs to it, else the first one. `ws.perms` holds the member's effective permissions once loaded. */
export function useCurrentWorkspace() {
  const { data, ...rest } = useWorkspaces();
  const id = useWorkspaceStore((s) => s.id);
  const base = data?.find((w) => w.id === id) ?? data?.[0];
  const me = useMe(base?.id).data;
  const ws = useMemo(() => (base ? { ...base, perms: Array.isArray(me?.permissions) ? new Set(me!.permissions) : undefined } : undefined), [base, me]);
  return { ws, workspaces: data, ...rest };
}

export const canManage = (r?: string) => r === "owner" || r === "admin";

const RANK: Record<string, number> = { viewer: 0, editor: 1, team_lead: 2, manager: 3, admin: 4, owner: 5 };
// A representative permission per legacy "minimum role" check, so existing controls follow the permission system (custom roles, overrides).
const MIN_PERM: Record<string, string> = { editor: "content.create", team_lead: "approvals.review", manager: "approvals.approve", admin: "settings.edit" };
/** Show/hide helper only; the server re-checks every request. Falls back to the built-in role ladder until permissions load. */
export const atLeast = (ws: Workspace | undefined, min: Role) => !ws ? false : ws.perms ? (min === "viewer" || ws.perms.has(MIN_PERM[min])) : (RANK[ws.role] ?? 0) >= RANK[min];

/** Effective permissions of the current member (UI only). */
export function usePermissions() {
  const { ws } = useCurrentWorkspace();
  const q = useMe(ws?.id);
  const set = new Set(Array.isArray(q.data?.permissions) ? q.data!.permissions : []);
  return { me: q.data, can: (p: string) => set.has(p), isLoading: q.isLoading };
}
