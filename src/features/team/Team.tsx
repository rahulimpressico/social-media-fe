import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { Button, Card, DownloadButton, ErrorNote, PageHeader, Select, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { useAuth } from "../../store/auth";
import { ROLE_LABEL, useCurrentWorkspace, usePermissions, type Role } from "../workspace/hooks";

const ROLES: Role[] = ["viewer", "editor", "team_lead", "manager", "admin", "owner"];
/** [what, lowest role that can]. Mirrors backend/app/core/permissions.py; the server is the authority. */
const ACCESS: [string, number][] = [
  ["View everything in the workspace", 0],
  ["Create and edit posts, ideas, notes, references, media; comment; request a review", 1],
  ["Assign tasks, review team work (first approval stage), see team and reports", 2],
  ["Final approve or reject posts; delete calendars; manage brands and campaigns", 3],
  ["Assign roles (including admin), edit workspace settings", 4],
  ["Delete the workspace", 5],
];

type Member = { id: string; user_id: string; role: Role; email: string; full_name: string };

export function Team() {
  const { ws } = useCurrentWorkspace();
  const me = useAuth((s) => s.user)!;
  const qc = useQueryClient();
  const base = `/workspaces/${ws?.id}`;
  const { can } = usePermissions();
  const manage = can("roles.assign"); // same permission the server checks
  const members = useQuery({ queryKey: ["members", ws?.id], queryFn: () => api<Member[]>(`${base}/members`), enabled: !!ws });
  const refresh = () => qc.invalidateQueries({ queryKey: ["members", ws?.id] });
  const roles = useQuery({ queryKey: ["roles", ws?.id], queryFn: () => api<{ key: string; name: string }[]>(`${base}/access/roles`), enabled: !!ws && can("roles.view") });
  const roleOptions = (roles.data ?? []).filter((r) => r.key !== "owner");
  const label = (k: string) => roleOptions.find((r) => r.key === k)?.name ?? ROLE_LABEL[k as Role] ?? k;

  const setRole = useMutation({ mutationFn: (v: { id: string; role: string }) => api(`${base}/members/${v.id}`, { method: "PATCH", json: { role: v.role } }), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id: string) => api(`${base}/members/${id}`, { method: "DELETE" }), onSuccess: refresh });

  const editable = (m: Member) => manage && m.role !== "owner" && m.user_id !== me.id; // the server refuses self-changes and the owner role

  return (
    <>
      <PageHeader title="Team" description="People with access to this workspace. To add someone new, ask the main administrator." actions={<DownloadButton label="Download Excel" path={`/workspaces/${ws?.id}/members/export`} filename="team.xlsx" />} />
      <ErrorNote error={setRole.error ?? remove.error} />
      <Card>
        {members.isLoading ? <div className="grid place-items-center py-10"><Spinner /></div> : (
          <ul className="divide-y divide-zinc-100">
            {members.data?.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{m.full_name}{m.user_id === me.id && <span className="ml-2 text-xs font-normal text-zinc-400">You</span>}</p><p className="truncate text-xs text-zinc-500">{m.email}</p></div>
                {editable(m) ? (
                  <Select aria-label={`Role for ${m.full_name}`} value={m.role} onChange={(e) => setRole.mutate({ id: m.id, role: e.target.value })} className="w-52">
                    {!roleOptions.some((r) => r.key === m.role) && <option value={m.role}>{label(m.role)}</option>}
                    {roleOptions.map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
                  </Select>
                ) : <span className="text-sm text-zinc-600" title={m.role === "owner" ? "The owner role can't be changed" : m.user_id === me.id ? "You can't change your own role" : "You don't have permission to change roles"}>{label(m.role)}</span>}
                {(editable(m) || (m.user_id === me.id && m.role !== "owner")) && (
                  <Button variant="ghost" aria-label={m.user_id === me.id ? "Leave workspace" : `Remove ${m.full_name}`} onClick={() => confirm(m.user_id === me.id ? "Leave this workspace?" : `Remove ${m.full_name}?`) && remove.mutate(m.id, { onSuccess: () => m.user_id === me.id && location.assign("/") })}><Trash2 className="size-4" /></Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card className="mt-4 overflow-x-auto p-5">
        <h2 className="mb-3 font-display font-bold">What each role can do</h2>
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead><tr className="text-xs text-ink-2"><th className="pb-2 font-medium">Permission</th>{ROLES.map((r) => <th key={r} className="pb-2 text-center font-medium">{ROLE_LABEL[r]}</th>)}</tr></thead>
          <tbody className="divide-y divide-divider">{ACCESS.map(([label, min]) => (
            <tr key={label}><td className="py-2 pr-3">{label}</td>{ROLES.map((r) => <td key={r} className="py-2 text-center">{ROLES.indexOf(r) >= min ? <span aria-label="Allowed" className="font-bold text-success">✓</span> : <span aria-label="Not allowed" className="text-ink-2/50">–</span>}</td>)}</tr>))}
          </tbody>
        </table>
      </Card>
    </>
  );
}
