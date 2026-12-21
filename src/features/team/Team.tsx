import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react";
import { Button, Card, DownloadButton, ErrorNote, PageHeader, Select, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { useAuth } from "../../store/auth";
import { ROLE_LABEL, canManage, useCurrentWorkspace, type Role } from "../workspace/hooks";

type Member = { id: string; user_id: string; role: Role; email: string; full_name: string };

export function Team() {
  const { ws } = useCurrentWorkspace();
  const me = useAuth((s) => s.user)!;
  const qc = useQueryClient();
  const base = `/workspaces/${ws?.id}`;
  const manage = canManage(ws?.role);
  const members = useQuery({ queryKey: ["members", ws?.id], queryFn: () => api<Member[]>(`${base}/members`), enabled: !!ws });
  const refresh = () => qc.invalidateQueries({ queryKey: ["members", ws?.id] });
  const roleOptions = (["admin", "manager", "editor", "viewer"] as Role[]).filter((r) => r !== "admin" || ws?.role === "owner");

  const setRole = useMutation({ mutationFn: (v: { id: string; role: Role }) => api(`${base}/members/${v.id}`, { method: "PATCH", json: { role: v.role } }), onSuccess: refresh });
  const remove = useMutation({ mutationFn: (id: string) => api(`${base}/members/${id}`, { method: "DELETE" }), onSuccess: refresh });

  const editable = (m: Member) => manage && m.role !== "owner" && (m.role !== "admin" || ws?.role === "owner");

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
                  <Select aria-label={`Role for ${m.full_name}`} value={m.role} onChange={(e) => setRole.mutate({ id: m.id, role: e.target.value as Role })} className="w-52">
                    {[...new Set([m.role, ...roleOptions])].map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </Select>
                ) : <span className="text-sm text-zinc-600">{ROLE_LABEL[m.role]}</span>}
                {(editable(m) || (m.user_id === me.id && m.role !== "owner")) && (
                  <Button variant="ghost" aria-label={m.user_id === me.id ? "Leave workspace" : `Remove ${m.full_name}`} onClick={() => confirm(m.user_id === me.id ? "Leave this workspace?" : `Remove ${m.full_name}?`) && remove.mutate(m.id, { onSuccess: () => m.user_id === me.id && location.assign("/") })}><Trash2 className="size-4" /></Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
