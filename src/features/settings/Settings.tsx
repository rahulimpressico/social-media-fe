import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { z } from "zod";
import { Button, Card, ErrorNote, Field, Input, PageHeader } from "../../components/ui";
import { api } from "../../services/api";
import { useAuth, type User } from "../../store/auth";
import { AiKeys } from "../ai/AiKeys";
import { password } from "../auth/pages";
import { canManage, useCurrentWorkspace, type Workspace } from "../workspace/hooks";

function Section({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <Card className="p-5">
      <h2 className="font-medium">{title}</h2>
      {desc && <p className="mt-0.5 text-sm text-zinc-500">{desc}</p>}
      <div className="mt-4">{children}</div>
    </Card>
  );
}

function Profile() {
  const { user, setUser } = useAuth();
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ full_name: z.string().trim().min(1, "Enter your name").max(120) })), defaultValues: { full_name: user!.full_name } });
  const m = useMutation({ mutationFn: (v: { full_name: string }) => api<User>("/auth/me", { method: "PATCH", json: v }), onSuccess: setUser });
  return (
    <Section title="Profile">
      <form onSubmit={handleSubmit((v) => m.mutate(v))} className="max-w-sm space-y-4" noValidate>
        <ErrorNote error={m.error} />
        <Field label="Full name" error={errors.full_name?.message}><Input {...register("full_name")} /></Field>
        <Field label="Email"><Input value={user!.email} disabled readOnly /></Field>
        <Button type="submit" loading={m.isPending}>{m.isSuccess ? "Saved" : "Save changes"}</Button>
      </form>
    </Section>
  );
}

const pwSchema = z.object({ current_password: z.string().min(1, "Enter your current password"), new_password: password });

function Security() {
  const qc = useQueryClient();
  const { register, handleSubmit, reset, formState: { errors } } = useForm({ resolver: zodResolver(pwSchema) });
  const m = useMutation({ mutationFn: (v: z.infer<typeof pwSchema>) => api("/auth/me/password", { method: "POST", json: v }), onSuccess: () => { reset(); qc.invalidateQueries({ queryKey: ["sessions"] }); } });
  const sessions = useQuery({ queryKey: ["sessions"], queryFn: () => api<{ id: string; user_agent: string; ip: string; last_used_at: string; current: boolean }[]>("/auth/me/sessions") });
  const revoke = useMutation({ mutationFn: (id: string) => api(`/auth/me/sessions/${id}`, { method: "DELETE" }), onSuccess: () => qc.invalidateQueries({ queryKey: ["sessions"] }) });
  return (<>
    <Section title="Password" desc="Changing your password signs you out of all other devices.">
      <form onSubmit={handleSubmit((v) => m.mutate(v))} className="max-w-sm space-y-4" noValidate>
        <ErrorNote error={m.error} />
        <Field label="Current password" error={errors.current_password?.message}><Input type="password" autoComplete="current-password" {...register("current_password")} /></Field>
        <Field label="New password" error={errors.new_password?.message}><Input type="password" autoComplete="new-password" {...register("new_password")} /></Field>
        <Button type="submit" loading={m.isPending}>{m.isSuccess ? "Password updated" : "Update password"}</Button>
      </form>
    </Section>
    <Section title="Active sessions" desc="Devices currently signed in to your account.">
      <ul className="divide-y divide-zinc-100">
        {sessions.data?.map((s) => (
          <li key={s.id} className="flex items-center gap-3 py-2.5">
            <div className="min-w-0 flex-1"><p className="truncate">{s.user_agent || "Unknown device"}{s.current && <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-xs text-emerald-700">This device</span>}</p><p className="text-xs text-zinc-500">{s.ip} · last active {new Date(s.last_used_at).toLocaleString()}</p></div>
            {!s.current && <Button variant="secondary" onClick={() => revoke.mutate(s.id)}>Sign out</Button>}
          </li>
        ))}
      </ul>
    </Section>
  </>);
}

function WorkspaceSettings({ ws }: { ws: Workspace }) {
  const qc = useQueryClient();
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(z.object({ name: z.string().trim().min(1, "Name is required").max(120) })), defaultValues: { name: ws.name } });
  const m = useMutation({ mutationFn: (v: { name: string }) => api(`/workspaces/${ws.id}`, { method: "PATCH", json: v }), onSuccess: () => qc.invalidateQueries({ queryKey: ["workspaces"] }) });
  return (
    <Section title="Workspace">
      <form onSubmit={handleSubmit((v) => m.mutate(v))} className="max-w-sm space-y-4" noValidate>
        <ErrorNote error={m.error} />
        <Field label="Workspace name" error={errors.name?.message}><Input {...register("name")} /></Field>
        <Button type="submit" loading={m.isPending}>{m.isSuccess ? "Saved" : "Save changes"}</Button>
      </form>
    </Section>
  );
}

export function Settings() {
  const { ws } = useCurrentWorkspace();
  return (
    <>
      <PageHeader title="Settings" />
      <div className="max-w-2xl space-y-4">
        <Profile />
        <Security />
        {ws && <Link to="/settings/access" className="block"><Card className="p-5 hover:bg-surface-soft"><h2 className="font-medium">Team &amp; Permissions</h2><p className="mt-0.5 text-sm text-zinc-500">Roles, individual permissions, teams and client access.</p></Card></Link>}
        {ws && canManage(ws.role) && <WorkspaceSettings key={ws.id} ws={ws} />}
        {ws && <AiKeys key={`ai-${ws.id}`} canManageFree={canManage(ws.role)} />}
      </div>
    </>
  );
}
