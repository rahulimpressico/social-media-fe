import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { Button, Card, ErrorNote, Field, Input, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { useAuth, useWorkspaceStore } from "../../store/auth";
import { useWorkspaces, type Workspace } from "./hooks";

const schema = z.object({ name: z.string().trim().min(1, "Give your workspace a name").max(120) });

/** First-run screen, also reachable from the workspace switcher. */
export function CreateWorkspacePage() {
  const nav = useNavigate();
  const qc = useQueryClient();
  const setId = useWorkspaceStore((s) => s.set);
  const { data } = useWorkspaces();
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(schema) });
  const m = useMutation({
    mutationFn: (v: z.infer<typeof schema>) => api<Workspace>("/workspaces", { method: "POST", json: { ...v, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } }),
    onSuccess: async (ws) => { await qc.invalidateQueries({ queryKey: ["workspaces"] }); setId(ws.id); nav("/", { replace: true }); },
  });
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <Card className="w-full max-w-md p-6">
        <h1 className="text-lg font-semibold tracking-tight">{data?.length ? "New workspace" : "Create your workspace"}</h1>
        <p className="mt-1 text-sm text-zinc-500">A workspace holds your brands, accounts, content and team. Agencies usually create one per client.</p>
        <form onSubmit={handleSubmit((v) => m.mutate(v))} className="mt-5 space-y-4" noValidate>
          <ErrorNote error={m.error} />
          <Field label="Workspace name" error={errors.name?.message}><Input autoFocus placeholder="Acme Marketing" {...register("name")} /></Field>
          <div className="flex gap-2">
            <Button type="submit" loading={m.isPending}>Create workspace</Button>
            {!!data?.length && <Button type="button" variant="ghost" onClick={() => nav(-1)}>Cancel</Button>}
          </div>
        </form>
      </Card>
    </main>
  );
}
