import { useQuery } from "@tanstack/react-query";
import { api } from "../../services/api";
import { useAuth, useWorkspaceStore } from "../../store/auth";

export type Role = "owner" | "admin" | "manager" | "editor" | "viewer";
export type Workspace = { id: string; name: string; slug: string; timezone: string; role: Role };

export const ROLE_LABEL: Record<Role, string> = { owner: "Workspace Owner", admin: "Admin", manager: "Social Media Manager", editor: "Editor", viewer: "Viewer" };

export function useWorkspaces() {
  const uid = useAuth((s) => s.user?.id);
  return useQuery({ queryKey: ["workspaces", uid], queryFn: () => api<Workspace[]>("/workspaces"), enabled: !!uid });
}

/** The active workspace: the persisted choice if the user still belongs to it, else the first one. */
export function useCurrentWorkspace() {
  const { data, ...rest } = useWorkspaces();
  const id = useWorkspaceStore((s) => s.id);
  const ws = data?.find((w) => w.id === id) ?? data?.[0];
  return { ws, workspaces: data, ...rest };
}

export const canManage = (r?: Role) => r === "owner" || r === "admin";

const RANK: Record<Role, number> = { viewer: 0, editor: 1, manager: 2, admin: 3, owner: 4 };
/** Mirrors backend permissions for showing/hiding controls; the server remains the authority. */
export const atLeast = (r: Role | undefined, min: Role) => !!r && RANK[r] >= RANK[min];
