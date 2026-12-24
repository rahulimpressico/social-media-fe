import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Search, UserPlus } from "lucide-react";
import { useState } from "react";
import { Navigate } from "react-router-dom";
import { Button, Card, DownloadButton, Empty, ErrorNote, Field, Input, Modal, PageHeader, Select, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { useAuth } from "../../store/auth";
import { ROLE_LABEL, type Role } from "../workspace/hooks";

type Membership = { workspace_id: string; workspace_name: string; role: Role };
type AdminUser = { id: string; email: string; full_name: string; created_at: string; is_active: boolean; email_verified: boolean; is_super_admin: boolean; platform_role: "SUPER_ADMIN" | "USER"; memberships: Membership[] };
type Page = { total: number; items: AdminUser[] };

const LIMIT = 25;
const ROLES = Object.keys(ROLE_LABEL) as Role[];

/** UI gate only; every /admin endpoint re-checks is_super_admin on the server. */
export function SuperAdminOnly({ children }: { children: React.ReactNode }) {
  return useAuth((s) => s.user?.is_super_admin) ? <>{children}</> : <Navigate to="/" replace />;
}

const Badge = ({ ok, on, off }: { ok: boolean; on: string; off: string }) => (
  <span className={clsx("rounded-full px-2.5 py-0.5 text-xs font-medium", ok ? "bg-success-bg text-success" : "bg-surface-soft text-danger")}>{ok ? on : off}</span>
);

type Ws = { id: string; name: string };
const ASSIGNABLE = ROLES.filter((r) => r !== "owner");
const emailOk = (e: string) => /^\S+@\S+\.\S+$/.test(e);

function CreateUser({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const workspaces = useQuery({ queryKey: ["admin-workspaces"], queryFn: () => api<Ws[]>("/admin/workspaces") });
  const [f, setF] = useState({ full_name: "", email: "", password: "", workspace_id: "", role: "editor" });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const m = useMutation({ mutationFn: () => api("/admin/users", { method: "POST", json: { ...f, workspace_id: f.workspace_id || null } }), onSuccess: () => { onDone(); onClose(); } });
  const submit = () => {
    const e: Record<string, string> = {};
    if (!f.full_name.trim()) e.full_name = "Enter a name";
    if (!emailOk(f.email)) e.email = "Enter a valid email";
    if (f.password.length < 10) e.password = "Use at least 10 characters";
    setErrs(e);
    if (!Object.keys(e).length) m.mutate();
  };
  return (
    <Modal title="Add user" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-4" noValidate>
        <ErrorNote error={m.error} />
        <Field label="Name" error={errs.full_name}><Input autoFocus value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
        <Field label="Email (login)" error={errs.email}><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Initial password" error={errs.password}><Input type="text" autoComplete="off" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Workspace (optional)"><Select value={f.workspace_id} onChange={(e) => setF({ ...f, workspace_id: e.target.value })}><option value="">None (no workspace)</option>{workspaces.data?.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select></Field>
          <Field label="Role" hint={f.workspace_id ? undefined : "Choose a workspace first: a role applies inside a workspace"}><Select value={f.role} disabled={!f.workspace_id} onChange={(e) => setF({ ...f, role: e.target.value })}>{ASSIGNABLE.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select></Field>
        </div>
        <p className="text-xs text-ink-2">The account is active and email-verified immediately. Share the password securely; the user can change it in Settings.</p>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancel</Button><Button type="submit" loading={m.isPending}>Create user</Button></div>
      </form>
    </Modal>
  );
}

function EditUser({ user, onDone }: { user: AdminUser; onDone: () => void }) {
  const [f, setF] = useState({ full_name: user.full_name, email: user.email, password: "" });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const m = useMutation({
    mutationFn: () => api("/admin/users/" + user.id, { method: "PATCH", json: { full_name: f.full_name, email: f.email, ...(f.password ? { password: f.password } : {}) } }),
    onSuccess: () => { setF((x) => ({ ...x, password: "" })); onDone(); },
  });
  const unlock = useMutation({ mutationFn: () => api("/admin/users/" + user.id, { method: "PATCH", json: { unlock: true } }), onSuccess: onDone });
  const dirty = f.full_name !== user.full_name || f.email !== user.email || !!f.password;
  const submit = () => {
    const e: Record<string, string> = {};
    if (!f.full_name.trim()) e.full_name = "Enter a name";
    if (!emailOk(f.email)) e.email = "Enter a valid email";
    if (f.password && f.password.length < 10) e.password = "Use at least 10 characters";
    setErrs(e);
    if (!Object.keys(e).length) m.mutate();
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="space-y-3" noValidate>
      <ErrorNote error={m.error ?? unlock.error} />
      <Field label="Name" error={errs.full_name}><Input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} /></Field>
      <Field label="Email (login)" error={errs.email}><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      <Field label="Set new password (leave blank to keep)" error={errs.password}><Input type="text" autoComplete="off" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      {f.password || f.email !== user.email ? <p className="text-xs text-ink-2">Changing the email or password signs this user out of all devices.</p> : null}
      <div className="flex flex-wrap gap-2"><Button type="submit" disabled={!dirty} loading={m.isPending}>{m.isSuccess && !dirty ? "Saved" : "Save changes"}</Button><Button type="button" variant="secondary" loading={unlock.isPending} onClick={() => unlock.mutate()}>{unlock.isSuccess ? "Unlocked" : "Unlock account"}</Button></div>
    </form>
  );
}

function Memberships({ user, onDone }: { user: AdminUser; onDone: () => void }) {
  const workspaces = useQuery({ queryKey: ["admin-workspaces"], queryFn: () => api<Ws[]>("/admin/workspaces") });
  const [ws, setWs] = useState(""); const [role, setRole] = useState("editor");
  const free = workspaces.data?.filter((w) => !user.memberships.some((m) => m.workspace_id === w.id)) ?? [];
  const add = useMutation({ mutationFn: () => api(`/admin/users/${user.id}/memberships/${ws}`, { method: "PUT", json: { role } }), onSuccess: () => { setWs(""); onDone(); } });
  const remove = useMutation({ mutationFn: (id: string) => api(`/admin/users/${user.id}/memberships/${id}`, { method: "DELETE" }), onSuccess: onDone });
  return (<>
    <ErrorNote error={add.error ?? remove.error} />
    {free.length > 0 && (
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Select aria-label="Workspace to add" className="min-w-40 flex-1" value={ws} onChange={(e) => setWs(e.target.value)}><option value="">Add to workspace…</option>{free.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select>
        <Select aria-label="Role to assign" className="w-44" value={role} onChange={(e) => setRole(e.target.value)}>{ASSIGNABLE.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</Select>
        <Button variant="secondary" disabled={!ws} loading={add.isPending} onClick={() => add.mutate()}>Add</Button>
      </div>)}
  </>);
}

export function AdminUsers() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ q: "", status: "all", role: "all" });
  const [applied, setApplied] = useState(form);
  const [offset, setOffset] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const qs = new URLSearchParams({ ...applied, limit: String(LIMIT), offset: String(offset) }).toString();
  const list = useQuery({ queryKey: ["admin-users", qs], queryFn: () => api<Page>(`/admin/users?${qs}`) });
  const user = list.data?.items.find((u) => u.id === sel);
  const refresh = () => qc.invalidateQueries({ queryKey: ["admin-users"] });
  const toggle = useMutation({ mutationFn: (u: AdminUser) => api(`/admin/users/${u.id}`, { method: "PATCH", json: { is_active: !u.is_active } }), onSuccess: refresh });
  const setRole = useMutation({ mutationFn: (v: { u: AdminUser; ws: string; role: Role }) => api(`/admin/users/${v.u.id}/memberships/${v.ws}`, { method: "PUT", json: { role: v.role } }), onSuccess: refresh });
  const del = useMutation({ mutationFn: (u: AdminUser) => api(`/admin/users/${u.id}`, { method: "DELETE" }), onSuccess: () => { setSel(null); refresh(); } });
  const removeMember = useMutation({ mutationFn: (v: { u: AdminUser; ws: string }) => api(`/admin/users/${v.u.id}/memberships/${v.ws}`, { method: "DELETE" }), onSuccess: refresh });
  const err = toggle.error ?? setRole.error ?? del.error ?? removeMember.error;
  const total = list.data?.total ?? 0;

  return (
    <>
      <PageHeader title="User management" description="Super Admin only. Every action is audited." actions={<div className="flex flex-wrap gap-2"><DownloadButton label="Download Excel" path="/admin/users/export" filename="users.xlsx" /><Button onClick={() => setCreating(true)}><UserPlus className="size-4" />Add user</Button></div>} />
      <Card className="p-4 sm:p-5">
        <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(e) => { e.preventDefault(); setOffset(0); setApplied(form); }}>
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-2" aria-hidden />
            <Input aria-label="Search users" placeholder="Search name or email" className="pl-10" value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} />
          </div>
          <Select aria-label="Status" className="sm:w-36" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option>
          </Select>
          <Select aria-label="Role" className="sm:w-44" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            <option value="all">All roles</option><option value="super_admin">Super Admin</option>
            {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </Select>
          <Button type="submit">Search</Button>
        </form>
        <div className="mt-4"><ErrorNote error={list.error ?? err} /></div>
        {list.isLoading ? <div className="grid place-items-center py-10"><Spinner /></div> : !list.data?.items.length ? <Empty icon={<Search className="size-6" />} title="No users found">Try a different search or filter.</Empty> : (
          <>
          <ul className="mt-4 space-y-2 md:hidden" aria-label="Users">
            {list.data.items.map((u) => (
              <li key={u.id} className="rounded-2xl bg-surface-soft p-3.5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0"><p className="truncate font-semibold">{u.full_name}</p><p className="truncate text-xs text-ink-2">{u.email}</p></div>
                  <Badge ok={u.is_active} on="Active" off="Inactive" />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-2">
                  {u.is_super_admin ? <span className="rounded-full bg-accent-soft px-2.5 py-0.5 font-semibold text-accent-ink">SUPER_ADMIN</span> : <span>User</span>}
                  <span>Registered <time dateTime={u.created_at}>{new Date(u.created_at).toLocaleDateString()}</time></span>
                </div>
                <Button variant="secondary" className="mt-3 h-11 w-full" onClick={() => setSel(u.id)} aria-label={`Manage ${u.full_name} (card)`}>Manage</Button>
              </li>
            ))}
          </ul>
          <div className="-mx-4 hidden overflow-x-auto px-4 sm:-mx-5 sm:px-5 md:block">
            <table className="w-full min-w-[40rem] border-separate border-spacing-0 text-sm">
              <caption className="sr-only">Registered users</caption>
              <thead><tr className="text-left text-xs text-ink-2">
                <th scope="col" className="sticky left-0 bg-surface py-2 pr-3 font-medium">User</th>
                <th scope="col" className="px-3 py-2 font-medium">Role</th>
                <th scope="col" className="px-3 py-2 font-medium">Status</th>
                <th scope="col" className="px-3 py-2 font-medium">Registered</th>
                <th scope="col" className="py-2 pl-3 text-right font-medium">Actions</th>
              </tr></thead>
              <tbody>
                {list.data.items.map((u) => (
                  <tr key={u.id}>
                    <th scope="row" className="sticky left-0 border-t border-divider bg-surface py-3 pr-3 text-left font-normal">
                      <span className="block max-w-56 truncate font-semibold">{u.full_name}</span><span className="block max-w-56 truncate text-xs text-ink-2">{u.email}</span>
                    </th>
                    <td className="border-t border-divider px-3 py-3">{u.is_super_admin ? <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent-ink">SUPER_ADMIN</span> : <span className="text-ink-2">User</span>}</td>
                    <td className="border-t border-divider px-3 py-3"><Badge ok={u.is_active} on="Active" off="Inactive" /></td>
                    <td className="border-t border-divider px-3 py-3 tabular-nums"><time dateTime={u.created_at}>{new Date(u.created_at).toLocaleDateString()}</time></td>
                    <td className="border-t border-divider py-3 pl-3 text-right">
                      <Button variant="secondary" className="h-11 sm:h-9" onClick={() => setSel(u.id)} aria-label={`Manage ${u.full_name}`}>Manage</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
        {total > LIMIT && (
          <div className="mt-4 flex items-center justify-between text-sm text-ink-2">
            <span>{offset + 1}–{Math.min(offset + LIMIT, total)} of {total}</span>
            <span className="flex gap-2">
              <Button variant="secondary" disabled={offset === 0} onClick={() => setOffset(offset - LIMIT)}>Previous</Button>
              <Button variant="secondary" disabled={offset + LIMIT >= total} onClick={() => setOffset(offset + LIMIT)}>Next</Button>
            </span>
          </div>
        )}
      </Card>

      {creating && <CreateUser onClose={() => setCreating(false)} onDone={refresh} />}
      {user && (
        <Modal title={user.full_name} onClose={() => setSel(null)}>
          <p className="mb-3 text-xs text-ink-2">Registered {new Date(user.created_at).toLocaleString()} · <Badge ok={user.is_active} on="Active" off="Inactive" /> <Badge ok={user.email_verified} on="Email verified" off="Email unverified" /></p>
          <EditUser key={user.id + user.email + user.full_name} user={user} onDone={refresh} />
          <h3 className="mb-2 mt-5 text-sm font-semibold">Workspace roles</h3>
          {user.memberships.length ? (
            <ul className="space-y-2">
              {user.memberships.map((m) => (
                <li key={m.workspace_id} className="flex items-center gap-3">
                  <span className="min-w-0 flex-1 truncate">{m.workspace_name}</span>
                  <Select aria-label={`Role in ${m.workspace_name}`} className="w-44" value={m.role} onChange={(e) => setRole.mutate({ u: user, ws: m.workspace_id, role: e.target.value as Role })}>
                    {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                  </Select>
                  <Button variant="ghost" aria-label={`Remove from ${m.workspace_name}`} onClick={() => confirm(`Remove ${user.full_name} from ${m.workspace_name}?`) && removeMember.mutate({ u: user, ws: m.workspace_id })}>✕</Button>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-ink-2">Not a member of any workspace.</p>}
          <Memberships user={user} onDone={refresh} />
          <ErrorNote error={err} />
          {user.is_super_admin ? <p className="mt-5 text-sm text-ink-2">The Super Admin account can't be deactivated or deleted.</p> : (
            <div className="mt-5 flex flex-wrap gap-2 border-t border-divider pt-4">
              <Button variant="secondary" loading={toggle.isPending} onClick={() => toggle.mutate(user)}>{user.is_active ? "Deactivate" : "Activate"}</Button>
              <Button variant="danger" loading={del.isPending} onClick={() => { if (confirm(`Permanently delete ${user.email}? This cannot be undone.`)) del.mutate(user); }}>Delete user</Button>
            </div>
          )}
        </Modal>
      )}
    </>
  );
}
