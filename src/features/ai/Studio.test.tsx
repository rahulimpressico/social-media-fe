import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, vi } from "vitest";
import { useAuth } from "../../store/auth";
import { StudioPage } from "./StudioPage";

const agents = [{ id: "custom", label: "Custom prompt", description: "your own", tier: "free" }, { id: "captions", label: "Captions", description: "5 captions", tier: "free", live: true }, { id: "hashtags", label: "Hashtags", description: "tags", tier: "free" }];
function mount(run: () => Response, onBody: (b: Record<string, unknown>) => void = () => {}, settings: object | null = null) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (u, init) => {
    const url = String(u);
    if (init?.method === "POST" && url.includes("/ai/agents/")) { onBody(JSON.parse(init.body as string)); return run(); }
    if (url.endsWith("/ai/settings")) return new Response(JSON.stringify(settings ?? { providers: [], free: null, my_paid: null, server_default: false }), { status: 200 });
    const body = url.includes("/ai/agents") ? agents : url.includes("/brands") ? [] : [{ id: "w1", name: "Acme", slug: "a", timezone: "UTC", role: "editor" }];
    return new Response(JSON.stringify(body), { status: 200 });
  });
  useAuth.setState({ token: "t", ready: true, user: { id: "u", email: "a@x.com", full_name: "A", timezone: "UTC", email_verified: true, is_super_admin: false } });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><StudioPage /></MemoryRouter></QueryClientProvider>);
}
afterEach(() => vi.restoreAllMocks());

test("generates captions and labels them as AI-generated", async () => {
  mount(() => new Response(JSON.stringify({ agent: "captions", result: { captions: ["Fresh brew, fresh start"] }, model: "gemini-x", key_used: "free", ai_generated: true }), { status: 200 }));
  await userEvent.type(await screen.findByLabelText("Topic"), "summer menu");
  await userEvent.click(screen.getByRole("button", { name: /Generate/ }));
  expect(await screen.findByText("Fresh brew, fresh start")).toBeInTheDocument();
  expect(screen.getByText(/AI-generated · gemini-x · free key/)).toBeInTheDocument();
});

test("points to Settings when no key is configured", async () => {
  mount(() => new Response(JSON.stringify({ error: { code: "not_configured", message: "AI isn't set up yet." } }), { status: 409 }));
  await userEvent.type(await screen.findByLabelText("Topic"), "x");
  await userEvent.click(screen.getByRole("button", { name: /Generate/ }));
  expect(await screen.findByRole("link", { name: /Add a free or paid API key/ })).toHaveAttribute("href", "/settings");
});

test("custom prompt sends the user's own text and shows the free-form answer", async () => {
  let sent: Record<string, unknown> = {};
  mount(() => new Response(JSON.stringify({ agent: "custom", result: { text: "Thread:\n1/ Hello" }, model: "m", key_used: "free", ai_generated: true }), { status: 200 }), (b) => { sent = b; });
  await userEvent.click(await screen.findByRole("button", { name: "Custom prompt" }));
  await userEvent.type(screen.getByLabelText("Your prompt"), "Write a launch thread");
  await userEvent.click(screen.getByRole("button", { name: /Generate/ }));
  expect(await screen.findByText(/1\/ Hello/)).toBeInTheDocument();
  expect(sent).toMatchObject({ topic: "Write a launch thread" });
});

test("built-in agents accept optional extra instructions", async () => {
  let sent: Record<string, unknown> = {};
  mount(() => new Response(JSON.stringify({ agent: "captions", result: { captions: ["x"] }, model: "m", key_used: "free", ai_generated: true }), { status: 200 }), (b) => { sent = b; });
  await userEvent.type(await screen.findByLabelText("Topic"), "menu");
  await userEvent.type(screen.getByLabelText(/Extra instructions/), "no emojis");
  await userEvent.click(screen.getByRole("button", { name: /Generate/ }));
  await screen.findByText("x");
  expect(sent).toMatchObject({ topic: "menu", instructions: "no emojis" });
});

test("AI results can be downloaded as a text file", async () => {
  URL.createObjectURL = vi.fn(() => "blob:x"); URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  mount(() => new Response(JSON.stringify({ agent: "captions", result: { captions: ["Fresh brew"] }, model: "m1", key_used: "free", ai_generated: true }), { status: 200 }));
  await userEvent.type(await screen.findByLabelText("Topic"), "menu");
  await userEvent.click(screen.getByRole("button", { name: /Generate/ }));
  await userEvent.click(await screen.findByRole("button", { name: "Download .txt" }));
  expect(click).toHaveBeenCalled();
  const blob = (URL.createObjectURL as ReturnType<typeof vi.fn>).mock.calls[0][0] as Blob;
  expect(await blob.text()).toContain("1. Fresh brew");
  expect(await blob.text()).toContain("AI-generated by m1");
});

test("a user with their own paid key can choose to use it, and it is off by default", async () => {
  const sent: Record<string, unknown>[] = [];
  const ok = () => new Response(JSON.stringify({ agent: "captions", result: { captions: ["x"] }, model: "m", key_used: "paid", ai_generated: true }), { status: 200 });
  mount(ok, (b) => sent.push(b), { providers: [], free: null, my_paid: { provider: "anthropic", model: "claude" }, server_default: false });
  const box = await screen.findByRole("checkbox", { name: /Use my paid key/ });
  expect(box).not.toBeChecked();
  await userEvent.type(screen.getByLabelText("Topic"), "menu");
  await userEvent.click(screen.getByRole("button", { name: /Generate/ }));
  await screen.findByText("x");
  await userEvent.click(box);
  await userEvent.click(screen.getByRole("button", { name: /Generate/ }));
  await vi.waitFor(() => expect(sent).toHaveLength(2));
  expect(sent.map((b) => b.use_paid)).toEqual([false, true]);
});

test("without a personal paid key the option is hidden and no preference is sent", async () => {
  let body: Record<string, unknown> = {};
  mount(() => new Response(JSON.stringify({ agent: "captions", result: { captions: ["x"] }, model: "m", key_used: "free", ai_generated: true }), { status: 200 }), (b) => { body = b; });
  await userEvent.type(await screen.findByLabelText("Topic"), "menu");
  expect(screen.queryByRole("checkbox", { name: /Use my paid key/ })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /Generate/ }));
  await screen.findByText("x");
  expect(body.use_paid).toBeNull();
});

test("every agent result has a plain-text download, including the post pack and text agents", async () => {
  const { toText } = await import("./StudioPage");
  const pack = toText({ agent: "post_pack", model: "m", key_used: "free", result: { hooks: ["a", "b", "c"], caption: "cap", hashtags: ["#x"], visual: "v", cta: "Save it", format: "reel" } } as never);
  expect(pack).toContain("1. a");
  expect(pack).toContain("Caption:\ncap");
  expect(pack).toContain("CTA: Save it");
  expect(toText({ agent: "reel_script", model: "m", key_used: "free", result: { text: "HOOK: x" } } as never)).toContain("HOOK: x");
});

test("live trends is opt-in, sent to the server, and the sources are shown", async () => {
  let sent: Record<string, unknown> = {};
  mount(() => new Response(JSON.stringify({ agent: "captions", result: { captions: ["Fresh brew"] }, model: "gemini-x", key_used: "free", ai_generated: true, live: { grounded: true, news: 1, sources: [{ title: "Coffee boom", url: "https://news.example/1", source: "Daily" }] } }), { status: 200 }), (b) => { sent = b; });
  const box = await screen.findByLabelText(/Live trends/);
  expect(box).not.toBeChecked();
  await userEvent.click(box);
  await userEvent.type(screen.getByLabelText("Topic"), "coffee");
  await userEvent.click(screen.getByRole("button", { name: "Generate" }));
  expect(await screen.findByRole("link", { name: "Coffee boom" })).toHaveAttribute("href", "https://news.example/1");
  expect(sent.live).toBe(true);
  expect(screen.getByText(/Google Search · 1 news headlines/)).toBeInTheDocument();
});
