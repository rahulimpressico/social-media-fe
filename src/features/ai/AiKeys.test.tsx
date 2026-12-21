import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, vi } from "vitest";
import { useAuth } from "../../store/auth";
import { AiKeys } from "./AiKeys";

const providers = [
  { id: "gemini", label: "Google Gemini", free_tier: true, default_model: "g", key_url: "https://aistudio.google.com/apikey" },
  { id: "anthropic", label: "Anthropic Claude", free_tier: false, default_model: "c", key_url: "https://console.anthropic.com/settings/keys" },
  { id: "groq", label: "Groq", free_tier: true, default_model: "l", key_url: "https://console.groq.com/keys" },
  { id: "openrouter", label: "OpenRouter", free_tier: true, default_model: "o", key_url: "https://openrouter.ai/keys" },
];
let calls: { url: string; method: string; body?: any }[]; // eslint-disable-line @typescript-eslint/no-explicit-any
function mount(canManageFree: boolean) {
  calls = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (u, init) => {
    const url = String(u);
    calls.push({ url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(init.body as string) : undefined });
    if (url.endsWith("/ai/settings")) return new Response(JSON.stringify({ providers, free: null, my_paid: null, server_default: false }));
    if (url.endsWith("/workspaces")) return new Response(JSON.stringify([{ id: "w1", name: "A", slug: "a", timezone: "UTC", role: "editor" }]));
    return new Response(JSON.stringify({ ok: true }));
  });
  useAuth.setState({ token: "t", ready: true, user: { id: "u", email: "a@x.com", full_name: "A", timezone: "UTC", email_verified: true, is_super_admin: false } });
  localStorage.setItem("smm-workspace", JSON.stringify({ state: { id: "w1" }, version: 0 }));
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><AiKeys canManageFree={canManageFree} /></QueryClientProvider>);
}
afterEach(() => vi.restoreAllMocks());

test("every member can save their own private paid key; only admins see the shared free key form", async () => {
  mount(false);
  const paid = await screen.findByRole("form", { name: "Your paid key (private)" });
  expect(screen.queryByRole("form", { name: "Workspace free key" })).not.toBeInTheDocument();
  expect(screen.getByText(/Ask a workspace admin/)).toBeInTheDocument();
  await userEvent.type(within(paid).getByLabelText("API key"), "sk-mine");
  await userEvent.click(within(paid).getByRole("button", { name: "Save" }));
  const put = await vi.waitFor(() => { const c = calls.find((x) => x.method === "PUT"); if (!c) throw new Error("no PUT"); return c; });
  expect(put.url).toMatch(/\/ai\/my-key$/);
  expect(put.body).toMatchObject({ provider: "anthropic", api_key: "sk-mine" });
});

test("workspace admins also manage the shared free key", async () => {
  mount(true);
  const free = await screen.findByRole("form", { name: "Workspace free key" });
  await userEvent.type(within(free).getByLabelText("API key"), "free-key");
  await userEvent.click(within(free).getByRole("button", { name: "Save" }));
  const put = await vi.waitFor(() => { const c = calls.find((x) => x.method === "PUT"); if (!c) throw new Error("no PUT"); return c; });
  expect(put.url).toMatch(/\/ai\/settings\/free$/);
});
