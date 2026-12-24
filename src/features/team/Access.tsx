import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { useState } from "react";
import { Button, Card, Drawer, ErrorNote, Field, Input, Modal, PageHeader, Select, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { useAuth } from "../../store/auth";
import { useCurrentWorkspace, usePermissions } from "../workspace/hooks";

type RoleDef = { key: string; name: string; system: boolean; locked: boolean; customised: boolean; permissions: string[] };
type Person = { id: string; user_id: string; name: string; email: string; role: string; role_name: string; team_id: string | null; team_name: string; manager_id: string | null; active: boolean; overrides: Record<string, boolean>; brand_ids: string[] | null; brand_names: string[] | null };
type PersonFull = Person & { role_permissions: string[]; effective: string[] };
type Team = { id: string; name: string; manager_id: string | null; lead_id: string | null };
type Brand = { id: string; name: string };
type Catalog = Record<string, string[]>;
type Audit = { id: string; action: string; actor: string; at: string; detail: Record<string, unknown> };

const useBase = () => { const { ws } = useCurrentWorkspace(); return { ws, base: `/workspaces/${ws?.id}/access` }; };
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Module x action grid. `inherited` (role) permissions render muted; `overrides` render as +/− marks so the two stay distinguishable. */
function Matrix({ catalog, value, inherited, canToggle, onToggle }: { catalog: Catalog; value: Set<string>; inherited?: Set<string>; canToggle: (p: string) => boolean; onToggle: (p: string, on: boolean) => void }) {
  const actions = [...new Set(Object.values(catalog).flat())];
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] text-left text-sm">
        <thead><tr className="text-xs text-ink-2"><th className="pb-2 font-medium">Module</th>{actions.map((a) => <th key={a} className="pb-2 text-center font-medium">{cap(a)}</th>)}</tr></thead>
        <tbody className="divide-y divide-divider">
          {Object.entries(catalog).map(([mod, acts]) => (
            <tr key={mod}>
              <td className="py-1.5 pr-3 font-medium">{cap(mod)}</td>
              {actions.map((a) => {
                if (!acts.includes(a)) return <td key={a} />;
                const p = `${mod}.${a}`, on = value.has(p), base = inherited?.has(p) ?? on, ok = canToggle(p);
                const mark = on && !base ? "+" : !on && base ? "−" : on ? "✓" : "";
                return (
                  <td key={a} className="py-1.5 text-center">
                    <button type="button" disabled={!ok} aria-pressed={on} aria-label={`${p}${on ? " allowed" : " not allowed"}${on !== base ? " (override)" : ""}`} onClick={() => onToggle(p, !on)}
                      className={clsx("size-7 rounded-md border text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                        on && base && "border-divider bg-surface-soft text-ink-2", on && !base && "border-accent bg-accent-soft text-accent-ink", !on && base && "border-danger/40 bg-danger/10 text-danger", !on && !base && "border-divider text-ink-2/40")}>
                      {mark || "·"}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {inherited && <p className="mt-2 text-xs text-ink-2">✓ inherited from role · <b className="text-accent-ink">+</b> extra permission for this person · <b className="text-danger">−</b> removed for this person</p>}
    </div>
  );
}

function PersonDrawer({ id, roles, teams, people, brands, catalog, onClose }: { id: string; roles: RoleDef[]; teams: Team[]; people: Person[]; brands: Brand[]; catalog: Catalog; onClose: () => void }) {
  const { base } = useBase();
  const { can, me } = usePermissions();
  const self = useAuth((s) => s.user)!;
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["access-person", id], queryFn: () => api<PersonFull>(`${base}/people/${id}`) });
  const [f, setF] = useState<Partial<Person> & { restrict?: boolean }>({});
  const p = q.data;
  const save = useMutation({
    mutationFn: (body: object) => api(`${base}/people/${id}`, { method: "PATCH", json: body }),
    onSuccess: () => { ["access-people", "access-person", "access-audit", "me-access"].forEach((k) => qc.invalidateQueries({ queryKey: [k] })); onClose(); },
  });
  if (!p) return <Drawer label="Member" onClose={onClose}><div className="grid place-items-center py-10"><Spinner /></div></Drawer>;
  const v = { ...p, ...f };
  const role = roles.find((r) => r.key === v.role);
  const roleBase = new Set(v.role === p.role ? p.role_permissions : role?.permissions ?? []);
  const overrides = v.overrides;
  const effective = new Set(role?.locked ? role.permissions : [...roleBase].filter((x) => overrides[x] !== false).concat(Object.keys(overrides).filter((x) => overrides[x])));
  const restricted = f.restrict ?? v.brand_ids !== null;
  const isSelf = p.user_id === self.id, isOwner = p.role === "owner", locked = isSelf || isOwner || !can("users.edit");
  const toggle = (perm: string, on: boolean) => {
    const o = { ...overrides };
    if (on === roleBase.has(perm)) delete o[perm]; else o[perm] = on;
    setF({ ...f, overrides: o });
  };
  const submit = () => save.mutate({
    ...(f.role !== undefined && { role: f.role }), ...(f.team_id !== undefined && { team_id: f.team_id }), ...(f.manager_id !== undefined && { manager_id: f.manager_id }),
    ...(f.active !== undefined && { active: f.active }), ...(f.overrides !== undefined && { overrides: f.overrides }),
    ...((f.brand_ids !== undefined || f.restrict !== undefined) && { brand_ids: restricted ? f.brand_ids ?? p.brand_ids ?? [] : null }),
  });
  return (
    <Drawer label={`Edit ${p.name}`} onClose={onClose}>
      <div className="space-y-5 p-5">
        <div><h2 className="font-display text-lg font-bold">{p.name}</h2><p className="text-sm text-ink-2">{p.email}</p></div>
        {isSelf && <p className="rounded-md bg-surface-soft p-3 text-sm">You can't change your own role or permissions.</p>}
        <ErrorNote error={save.error} />
        <Field label="Role">
          <Select disabled={locked || !can("roles.assign")} value={v.role} onChange={(e) => setF({ ...f, role: e.target.value, overrides: {} })}>
            {roles.filter((r) => r.key !== "owner" || r.key === p.role).map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Team"><Select disabled={locked} value={v.team_id ?? ""} onChange={(e) => setF({ ...f, team_id: e.target.value || null })}><option value="">No team</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
          <Field label="Manager"><Select disabled={locked} value={v.manager_id ?? ""} onChange={(e) => setF({ ...f, manager_id: e.target.value || null })}><option value="">No manager</option>{people.filter((x) => x.user_id !== p.user_id).map((x) => <option key={x.user_id} value={x.user_id}>{x.name}</option>)}</Select></Field>
        </div>
        <fieldset disabled={locked || v.role === "admin"} className="space-y-2">
          <legend className="text-sm font-medium">Client access</legend>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!restricted} onChange={(e) => setF({ ...f, restrict: !e.target.checked, brand_ids: f.brand_ids ?? p.brand_ids ?? [] })} /> All clients</label>
          {restricted && <div className="grid gap-1 pl-6">{brands.map((b) => {
            const sel = (v.brand_ids ?? []).includes(b.id);
            return <label key={b.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={sel} onChange={() => setF({ ...f, restrict: true, brand_ids: sel ? (v.brand_ids ?? []).filter((x) => x !== b.id) : [...(v.brand_ids ?? []), b.id] })} />{b.name}</label>;
          })}{!brands.length && <p className="text-sm text-ink-2">No clients yet.</p>}</div>}
        </fieldset>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={locked} checked={v.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Account active</label>
        <div>
          <h3 className="mb-2 text-sm font-medium">Permissions</h3>
          {role?.locked ? <p className="text-sm text-ink-2">{role.name} always has every permission.</p>
            : <Matrix catalog={catalog} value={effective} inherited={roleBase} canToggle={(perm) => !locked && can("roles.assign") && (!!me?.admin || can(perm))} onToggle={toggle} />}
        </div>
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={save.isPending} disabled={locked || !Object.keys(f).length} onClick={submit}>Save changes</Button></div>
      </div>
    </Drawer>
  );
}

function People({ roles, teams, catalog }: { roles: RoleDef[]; teams: Team[]; catalog: Catalog }) {
  const { base, ws } = useBase();
  const people = useQuery({ queryKey: ["access-people", ws?.id], queryFn: () => api<Person[]>(`${base}/people`) });
  const brands = useQuery({ queryKey: ["brands", ws?.id], queryFn: () => api<Brand[]>(`/workspaces/${ws!.id}/brands`) });
  const [open, setOpen] = useState<string | null>(null);
  if (people.isLoading) return <div className="grid place-items-center py-10"><Spinner /></div>;
  const list = people.data ?? [];
  const byUser = new Map(list.map((x) => [x.user_id, x.name]));
  return (
    <Card className="overflow-x-auto">
      <table className="w-full min-w-[48rem] text-left text-sm">
        <thead><tr className="border-b border-divider text-xs text-ink-2">{["Name", "Email", "Role", "Team", "Manager", "Status", "Clients", ""].map((h) => <th key={h} className="px-4 py-2.5 font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-divider">
          {list.map((x) => (
            <tr key={x.id}>
              <td className="px-4 py-2.5 font-medium">{x.name}</td><td className="px-4 py-2.5 text-ink-2">{x.email}</td><td className="px-4 py-2.5">{x.role_name}</td>
              <td className="px-4 py-2.5">{x.team_name || "–"}</td><td className="px-4 py-2.5">{(x.manager_id && byUser.get(x.manager_id)) || "–"}</td>
              <td className="px-4 py-2.5"><span className={clsx("rounded-full px-2 py-0.5 text-xs", x.active ? "bg-success-bg text-success" : "bg-danger/10 text-danger")}>{x.active ? "Active" : "Inactive"}</span></td>
              <td className="px-4 py-2.5">{x.brand_names === null ? "All" : x.brand_names.join(", ") || "None"}</td>
              <td className="px-4 py-2.5 text-right"><Button variant="secondary" onClick={() => setOpen(x.id)}>Edit permissions</Button></td>
            </tr>
          ))}
        </tbody>
      </table>
      {open && <PersonDrawer id={open} roles={roles} teams={teams} people={list} brands={brands.data ?? []} catalog={catalog} onClose={() => setOpen(null)} />}
    </Card>
  );
}

function Roles({ roles, catalog }: { roles: RoleDef[]; catalog: Catalog }) {
  const { base } = useBase();
  const { can, me } = usePermissions();
  const qc = useQueryClient();
  const [sel, setSel] = useState("manager");
  const [draft, setDraft] = useState<Set<string> | null>(null);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const r = roles.find((x) => x.key === sel) ?? roles[0];
  const done = () => { qc.invalidateQueries({ queryKey: ["access-roles"] }); qc.invalidateQueries({ queryKey: ["access-audit"] }); setDraft(null); };
  const save = useMutation({ mutationFn: () => api(`${base}/roles/${r.key}`, { method: "PUT", json: { name: r.name, permissions: [...(draft ?? [])] } }), onSuccess: done });
  const add = useMutation({ mutationFn: () => api<RoleDef>(`${base}/roles`, { method: "POST", json: { name, permissions: ["dashboard.view"] } }), onSuccess: (n) => { done(); setAdding(false); setName(""); setSel(n.key); } });
  const del = useMutation({ mutationFn: () => api(`${base}/roles/${r.key}`, { method: "DELETE" }), onSuccess: () => { done(); setSel("manager"); } });
  const value = draft ?? new Set(r.permissions);
  return (
    <Card className="p-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select aria-label="Role" className="w-56" value={r.key} onChange={(e) => { setSel(e.target.value); setDraft(null); }}>{roles.map((x) => <option key={x.key} value={x.key}>{x.name}{x.customised ? " (edited)" : ""}</option>)}</Select>
        {can("roles.create") && <Button variant="secondary" onClick={() => setAdding(true)}>New role</Button>}
        {can("roles.delete") && (!r.system || r.customised) && <Button variant="ghost" loading={del.isPending} onClick={() => confirm(r.system ? "Reset to the default permissions?" : "Delete this role?") && del.mutate()}>{r.system ? "Reset to default" : "Delete role"}</Button>}
      </div>
      <ErrorNote error={save.error ?? add.error ?? del.error} />
      {r.locked ? <p className="text-sm text-ink-2">{r.name} always has every permission.</p> : (
        <>
          <Matrix catalog={catalog} value={value} canToggle={(p) => can("roles.edit") && (!!me?.admin || can(p))} onToggle={(p, on) => { const n = new Set(value); on ? n.add(p) : n.delete(p); setDraft(n); }} />
          <div className="mt-4 flex justify-end"><Button disabled={!draft} loading={save.isPending} onClick={() => save.mutate()}>Save role</Button></div>
        </>
      )}
      {adding && <Modal title="New role" onClose={() => setAdding(false)}><form className="space-y-4" onSubmit={(e) => { e.preventDefault(); name.trim() && add.mutate(); }}><Field label="Role name"><Input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={80} /></Field><p className="text-sm text-ink-2">It starts with dashboard access only; tick the permissions it needs afterwards.</p><Button type="submit" loading={add.isPending}>Create role</Button></form></Modal>}
    </Card>
  );
}

function Teams({ teams }: { teams: Team[] }) {
  const { base, ws } = useBase();
  const { can } = usePermissions();
  const qc = useQueryClient();
  const people = useQuery({ queryKey: ["access-people", ws?.id], queryFn: () => api<Person[]>(`${base}/people`) });
  const [f, setF] = useState({ name: "", manager_id: "", lead_id: "" });
  const refresh = () => qc.invalidateQueries({ queryKey: ["access-teams"] });
  const add = useMutation({ mutationFn: () => api(`${base}/teams`, { method: "POST", json: { name: f.name, manager_id: f.manager_id || null, lead_id: f.lead_id || null } }), onSuccess: () => { refresh(); setF({ name: "", manager_id: "", lead_id: "" }); } });
  const del = useMutation({ mutationFn: (id: string) => api(`${base}/teams/${id}`, { method: "DELETE" }), onSuccess: refresh });
  const nm = (u: string | null) => people.data?.find((x) => x.user_id === u)?.name ?? "–";
  const opts = <>{<option value="">–</option>}{people.data?.map((x) => <option key={x.user_id} value={x.user_id}>{x.name}</option>)}</>;
  return (
    <Card className="p-5">
      <ErrorNote error={add.error ?? del.error} />
      <ul className="divide-y divide-divider">
        {teams.map((t) => <li key={t.id} className="flex items-center gap-3 py-2.5 text-sm"><span className="flex-1 font-medium">{t.name}</span><span className="text-ink-2">Manager: {nm(t.manager_id)} · Lead: {nm(t.lead_id)}</span>{can("team.delete") && <Button variant="ghost" onClick={() => confirm(`Delete ${t.name}?`) && del.mutate(t.id)}>Delete</Button>}</li>)}
        {!teams.length && <li className="py-4 text-sm text-ink-2">No teams yet.</li>}
      </ul>
      {can("team.create") && (
        <form className="mt-4 grid gap-3 sm:grid-cols-4" onSubmit={(e) => { e.preventDefault(); f.name.trim() && add.mutate(); }}>
          <Input placeholder="Team name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} maxLength={120} />
          <Select aria-label="Manager" value={f.manager_id} onChange={(e) => setF({ ...f, manager_id: e.target.value })}>{opts}</Select>
          <Select aria-label="Team lead" value={f.lead_id} onChange={(e) => setF({ ...f, lead_id: e.target.value })}>{opts}</Select>
          <Button type="submit" loading={add.isPending}>Add team</Button>
        </form>
      )}
    </Card>
  );
}

function AuditLog() {
  const { base, ws } = useBase();
  const q = useQuery({ queryKey: ["access-audit", ws?.id], queryFn: () => api<Audit[]>(`${base}/audit`) });
  return (
    <Card>
      {q.isLoading ? <div className="grid place-items-center py-10"><Spinner /></div> : (
        <ul className="divide-y divide-divider">
          {q.data?.map((a) => <li key={a.id} className="px-4 py-2.5 text-sm"><span className="font-medium">{a.actor || "System"}</span> · {a.action} <span className="text-xs text-ink-2">{new Date(a.at).toLocaleString()}</span><pre className="mt-1 overflow-x-auto text-xs text-ink-2">{JSON.stringify(a.detail)}</pre></li>)}
          {!q.data?.length && <li className="px-4 py-6 text-sm text-ink-2">No changes recorded yet.</li>}
        </ul>
      )}
    </Card>
  );
}

const TABS = [["people", "People", "users.view"], ["roles", "Roles", "roles.view"], ["teams", "Teams", "team.view"], ["audit", "Audit log", "settings.manage"]] as const;

/** Settings → Team & Permissions. */
export function Access() {
  const { base, ws } = useBase();
  const { can, isLoading } = usePermissions();
  const [tab, setTab] = useState<string>("people");
  const roles = useQuery({ queryKey: ["access-roles", ws?.id], queryFn: () => api<RoleDef[]>(`${base}/roles`), enabled: can("roles.view") });
  const catalog = useQuery({ queryKey: ["access-catalog", ws?.id], queryFn: () => api<Catalog>(`${base}/catalog`), enabled: can("roles.view") });
  const teams = useQuery({ queryKey: ["access-teams", ws?.id], queryFn: () => api<Team[]>(`${base}/teams`), enabled: can("team.view") });
  if (isLoading) return <div className="grid place-items-center py-10"><Spinner /></div>;
  const tabs = TABS.filter(([, , p]) => can(p));
  if (!tabs.length) return <><PageHeader title="Team & Permissions" /><p className="text-sm text-ink-2">You don't have access to this section.</p></>;
  const active = tabs.find(([k]) => k === tab)?.[0] ?? tabs[0][0];
  const ready = roles.data && catalog.data;
  return (
    <>
      <PageHeader title="Team & Permissions" description="Roles, individual permissions, teams and client access. Changes apply on the person's next request." />
      <div role="tablist" className="mb-4 flex gap-1 border-b border-divider">{tabs.map(([k, l]) => <button key={k} role="tab" aria-selected={active === k} onClick={() => setTab(k)} className={clsx("px-3 py-2 text-sm", active === k ? "border-b-2 border-accent font-semibold" : "text-ink-2")}>{l}</button>)}</div>
      {active === "audit" ? <AuditLog /> : active === "teams" ? <Teams teams={teams.data ?? []} /> : !ready ? <div className="grid place-items-center py-10"><Spinner /></div>
        : active === "roles" ? <Roles roles={roles.data!} catalog={catalog.data!} /> : <People roles={roles.data!} teams={teams.data ?? []} catalog={catalog.data!} />}
    </>
  );
}
