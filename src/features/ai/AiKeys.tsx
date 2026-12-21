import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button, Card, ErrorNote, Field, Input, Select, Spinner } from "../../components/ui";
import { api } from "../../services/api";
import { useCurrentWorkspace } from "../workspace/hooks";
import { useAiSettings, type ProviderInfo, type Tier } from "./hooks";

type Slot = { id: "free" | "paid"; title: string; desc: string; providers: string[]; path: string };
const FREE: Slot = { id: "free", title: "Workspace free key", desc: "Shared by everyone in this workspace for small tasks (captions, hashtags, ideas). Free tiers have rate limits.", providers: ["gemini", "groq", "openrouter"], path: "settings/free" };
const PAID: Slot = { id: "paid", title: "Your paid key (private)", desc: "Only you can use it, only for your own requests, and it is billed by the provider to you. Teammates and admins never see or use it.", providers: ["anthropic", "gemini", "openrouter"], path: "my-key" };

function KeySlot({ slot, providers, current }: { slot: Slot; providers: ProviderInfo[]; current: { provider: string; model: string } | null }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const options = slot.providers.map((id) => providers.find((p) => p.id === id)!).filter(Boolean);
  const [provider, setProvider] = useState(current?.provider ?? options[0].id);
  const [model, setModel] = useState(current?.model ?? "");
  const [key, setKey] = useState("");
  const info = options.find((p) => p.id === provider) ?? options[0];
  const base = `/workspaces/${ws!.id}/ai/${slot.path}`;
  const done = () => { setKey(""); qc.invalidateQueries({ queryKey: ["ai-settings"] }); };
  const save = useMutation({ mutationFn: () => api(base, { method: "PUT", json: { provider, model, api_key: key } }), onSuccess: done });
  const remove = useMutation({ mutationFn: () => api(base, { method: "DELETE" }), onSuccess: () => { setModel(""); done(); } });
  return (
    <form className="space-y-3 rounded-2xl bg-surface-soft p-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }} aria-label={slot.title}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-display font-bold">{slot.title}</h3>
        <span className={current ? "rounded-full bg-success-bg px-2.5 py-0.5 text-xs font-medium text-success" : "rounded-full bg-surface px-2.5 py-0.5 text-xs text-ink-2"}>{current ? "Key saved" : "Not set"}</span>
      </div>
      <p className="text-[13px] text-ink-2">{slot.desc}</p>
      <Field label="Provider"><Select value={provider} onChange={(e) => { setProvider(e.target.value); setModel(""); }}>{options.map((p) => <option key={p.id} value={p.id}>{p.label}{p.free_tier ? " (free tier)" : ""}</option>)}</Select></Field>
      <Field label="Model (optional)"><Input value={model} placeholder={info.default_model} onChange={(e) => setModel(e.target.value)} /></Field>
      <Field label="API key"><Input type="password" autoComplete="off" value={key} placeholder={current ? "Saved. Leave blank to keep it" : "Paste your key"} onChange={(e) => setKey(e.target.value)} /></Field>
      <p className="text-xs text-ink-2">Get a key at <a href={info.key_url} target="_blank" rel="noreferrer" className="font-medium text-accent-ink underline">{new URL(info.key_url).hostname}</a>. Keys are encrypted and never shown again.</p>
      <ErrorNote error={save.error ?? remove.error} />
      <div className="flex gap-2">
        <Button type="submit" loading={save.isPending} disabled={!key && !current}>Save</Button>
        {current && <Button type="button" variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>Remove</Button>}
      </div>
    </form>
  );
}

/** Everyone manages their own paid key; only workspace admins manage the shared free key. */
export function AiKeys({ canManageFree }: { canManageFree: boolean }) {
  const q = useAiSettings();
  return (
    <Card className="p-5">
      <h2 className="font-medium">AI keys</h2>
      <p className="mt-0.5 text-sm text-ink-2">Bring your own key. Your paid key belongs to you alone; the free key is shared by the workspace.</p>
      <div className="mt-4">
        {q.isLoading ? <Spinner /> : q.data && (
          <div className="grid gap-4 sm:grid-cols-2">
            <KeySlot key={`paid-${q.data.my_paid?.provider ?? ""}`} slot={PAID} providers={q.data.providers} current={q.data.my_paid} />
            {canManageFree
              ? <KeySlot key={`free-${q.data.free?.provider ?? ""}`} slot={FREE} providers={q.data.providers} current={q.data.free} />
              : <div className="rounded-2xl bg-surface-soft p-4"><h3 className="font-display font-bold">{FREE.title}</h3><p className="mt-1 text-[13px] text-ink-2">{FREE.desc}</p><p className="mt-3 text-sm">{q.data.free ? `Set up (${q.data.free.provider}).` : "Not set up. Ask a workspace admin."}</p></div>}
          </div>
        )}
        {q.data?.server_default && <p className="mt-3 text-xs text-ink-2">A server-wide key is also configured and is used when nobody has set their own.</p>}
        <ErrorNote error={q.error} />
      </div>
    </Card>
  );
}
