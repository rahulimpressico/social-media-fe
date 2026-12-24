import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, vi } from "vitest";
import { useAuth } from "../../store/auth";
import { DailyWorkspace } from "./DailyWorkspace";
import { LinkedRecords } from "./links";
import { IdeasPage, NotesPage, StrategiesPage, TasksPage } from "./pages";
import { Markdown, RichText } from "./rich";

type Call = { url: string; method: string; body?: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
const ws = (role: string) => [{ id: "w1", name: "Acme", slug: "a", timezone: "UTC", role }];
const page = (items: object[]) => ({ total: items.length, page: 1, page_size: 24, items });
let calls: Call[];

/** `routes` maps "METHOD path-fragment" to a JSON body; the first match wins. */
function mount(ui: React.ReactNode, role: string, routes: Record<string, unknown> = {}, at = "/") {
  calls = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (u, init) => {
    const url = String(u), method = init?.method ?? "GET";
    calls.push({ url, method, body: init?.body && typeof init.body === "string" ? JSON.parse(init.body) : undefined });
    for (const [k, v] of Object.entries(routes)) { const [m, frag] = k.split(" "); if (m === method && url.includes(frag)) return new Response(v === null ? null : JSON.stringify(v), { status: method === "POST" ? 201 : v === null ? 204 : 200 }); }
    if (url.endsWith("/workspaces")) return new Response(JSON.stringify(ws(role)));
    if (url.includes("/brands") || url.includes("/links") || url.includes("/versions")) return new Response("[]");
    if (url.includes("/members")) return new Response(JSON.stringify([{ id: "m", user_id: "u1", role: "editor", email: "a@x.com", full_name: "Ann" }]));
    return new Response(JSON.stringify(page([])));
  });
  useAuth.setState({ token: "t", ready: true, user: { id: "u1", email: "a@x.com", full_name: "Ann Lee", timezone: "UTC", email_verified: true, is_super_admin: false } });
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[at]}>
    <Routes><Route path="*" element={ui} /></Routes></MemoryRouter></QueryClientProvider>);
}
beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

test("markdown renders formatting but never links or markup that could run code", () => {
  render(<Markdown text={'# Title\n\n**bold** and *it* [ok](https://a.com) [bad](javascript:alert(1))\n\n- one\n- two\n\n<script>alert(1)</script>'} />);
  expect(screen.getByRole("heading", { name: "Title" })).toBeInTheDocument();
  expect(screen.getByText("bold").tagName).toBe("STRONG");
  expect(screen.getByRole("link", { name: "ok" })).toHaveAttribute("rel", expect.stringContaining("noopener"));
  expect(screen.queryByRole("link", { name: "bad" })).not.toBeInTheDocument();
  expect(screen.getAllByRole("listitem")).toHaveLength(2);
  expect(document.querySelector("script")).toBeNull();
  expect(screen.getByText("<script>alert(1)</script>")).toBeInTheDocument();
});

test("rich text toolbar formats the selection and previews it", async () => {
  function Host() { const [v, setV] = useState("make this bold"); return <RichText label="Body" value={v} onChange={setV} />; }
  render(<Host />);
  const ta = screen.getByLabelText("Body") as HTMLTextAreaElement;
  ta.setSelectionRange(5, 9);
  await userEvent.click(screen.getByRole("button", { name: "Bold" }));
  expect(ta.value).toBe("make **this** bold");
  await userEvent.click(screen.getByRole("button", { name: "Bulleted list" }));
  expect(ta.value.startsWith("- make")).toBe(true);
  await userEvent.click(screen.getByRole("button", { name: "Preview" }));
  expect(screen.getByText("this").tagName).toBe("STRONG");
});

const note = { id: "n1", title: "Kickoff", body: "**Agenda**", note_type: "meeting", category: "Clients", tags: ["q1"], pinned: false, favourite: false, brand_id: null, competitor_id: null, brand_name: "", competitor_name: "", author_name: "Ann", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };

test("notes: list, search, filter, create, pin and delete all hit the API", async () => {
  mount(<NotesPage />, "editor", { "GET work-notes": page([note]), "POST work-notes": note, "PATCH work-notes/n1": { ...note, pinned: true }, "DELETE work-notes/n1": null });
  expect(await screen.findByText("Kickoff")).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText("Search Notes & Documentation"), "agenda{Enter}");
  await waitFor(() => expect(calls.some((c) => c.url.includes("q=agenda"))).toBe(true));
  await userEvent.selectOptions(screen.getByLabelText("Filter by Type"), "meeting");
  await waitFor(() => expect(calls.some((c) => c.url.includes("note_type=meeting"))).toBe(true));
  await userEvent.click(screen.getByRole("button", { name: "Pin Kickoff" }));
  await waitFor(() => expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ pinned: true }));
  vi.spyOn(window, "confirm").mockReturnValue(true);
  await userEvent.click(screen.getByRole("button", { name: "Delete Kickoff" }));
  await waitFor(() => expect(calls.some((c) => c.method === "DELETE" && c.url.endsWith("/work-notes/n1"))).toBe(true));
  await userEvent.click(screen.getAllByRole("button", { name: /New note/ })[0]);
  const dlg = screen.getByRole("dialog", { name: "New note" });
  await userEvent.type(within(dlg).getByLabelText("Title"), "Fresh idea");
  await userEvent.type(within(dlg).getByLabelText("Tags"), "alpha{Enter}beta{Enter}");
  await userEvent.type(within(dlg).getByLabelText("Note"), "hello");
  await userEvent.click(within(dlg).getByRole("button", { name: "Create note" }));
  await waitFor(() => expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({ title: "Fresh idea", tags: ["alpha", "beta"], body: "hello", note_type: "personal", brand_id: null }));
});

test("empty state invites the first note; viewers cannot create or delete", async () => {
  mount(<NotesPage />, "viewer");
  expect(await screen.findByText(/No notes & documentation yet/i)).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /New note/ })).not.toBeInTheDocument();
});

test("opening a record from a link (?open=id) loads it into the editor", async () => {
  mount(<NotesPage />, "editor", { "GET work-notes/n1": note, "GET links": [], "GET members": [] }, "/notes?open=n1");
  expect(await screen.findByRole("dialog", { name: "Edit note" })).toBeInTheDocument();
  expect(screen.getByLabelText("Title")).toHaveValue("Kickoff");
});

test("linked records: show, add and unlink without retyping anything", async () => {
  const linked = [{ link_id: "l1", type: "reference", id: "r1", label: "Reference", title: "Great reel", href: "/references?open=r1" }];
  mount(<LinkedRecords type="idea" id="i1" />, "editor", { "GET links/search": [{ id: "s1", title: "Q1 strategy" }], "GET links?": linked, "POST links": linked, "DELETE links/l1": null });
  const link = await screen.findByRole("link", { name: "Great reel" });
  expect(link).toHaveAttribute("href", "/references?open=r1");
  await userEvent.click(screen.getByRole("button", { name: "Link a record" }));
  await userEvent.selectOptions(screen.getByLabelText("Record type"), "strategy");
  await userEvent.click(await screen.findByRole("button", { name: /Q1 strategy/ }));
  await waitFor(() => expect(calls.find((c) => c.method === "POST")?.body).toEqual({ a_type: "idea", a_id: "i1", b_type: "strategy", b_id: "s1" }));
  await userEvent.click(screen.getByRole("button", { name: "Unlink Great reel" }));
  await waitFor(() => expect(calls.some((c) => c.method === "DELETE" && c.url.endsWith("/links/l1"))).toBe(true));
});

test("an idea becomes a calendar post in one step", async () => {
  const idea = { id: "i1", title: "Behind the scenes", description: "", platform: "instagram", format: "reel", pillar: "", hook: "Wow", creative_instructions: "", priority: "high", tags: [], status: "new", brand_id: null, brand_name: "", author_name: "", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };
  mount(<IdeasPage />, "editor", { "GET ideas": page([idea]), "GET calendars": [{ id: "c1", name: "Q1 plan" }], "POST ideas/i1/to-calendar": { href: "/calendar/c1" } });
  await userEvent.click(await screen.findByRole("button", { name: "Add Behind the scenes to calendar" }));
  const dlg = screen.getByRole("dialog", { name: "Add idea to calendar" });
  await userEvent.click(await within(dlg).findByRole("button", { name: "Create post" }));
  await waitFor(() => expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({ calendar_id: "c1" }));
});

test("tasks are grouped into overdue, today and completed, and can be completed with a checkbox", async () => {
  const d = new Date(), p = (n: number) => String(n).padStart(2, "0"), ymd = (x: Date) => `${x.getFullYear()}-${p(x.getMonth() + 1)}-${p(x.getDate())}`;
  const yesterday = new Date(d.getTime() - 864e5);
  const t = (id: string, title: string, due: string | null, status = "pending") => ({ id, title, description: "", assignee_id: "u1", assignee_name: "Ann", due_date: due, priority: "medium", category: "", status, reminder_at: null, completed_at: null, brand_id: null, brand_name: "", author_name: "", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" });
  mount(<TasksPage />, "editor", { "GET tasks": page([t("a", "Late one", ymd(yesterday)), t("b", "Today one", ymd(d)), t("c", "Done one", null, "completed")]), "PATCH tasks/a": t("a", "Late one", null, "completed") });
  expect(await screen.findByRole("region", { name: "Overdue" })).toHaveTextContent("Late one");
  expect(screen.getByRole("region", { name: "Due today" })).toHaveTextContent("Today one");
  expect(screen.getByRole("region", { name: "Completed" })).toHaveTextContent("Done one");
  expect(calls.some((c) => c.url.includes("/tasks?") && c.url.includes("assignee=me"))).toBe(true); // "My tasks" is the default scope
  await userEvent.click(screen.getByRole("checkbox", { name: "Mark Late one done" }));
  await waitFor(() => expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ status: "completed" }));
  await userEvent.click(screen.getByRole("button", { name: "All tasks" }));
  await waitFor(() => expect(calls.at(-1)!.url).not.toContain("assignee=me"));
});

test("strategy editor shows version history and restores an earlier version", async () => {
  const s = { id: "s1", name: "Brand strategy", strategy_type: "brand", status: "active", objective: "Leads", description: "", target_audience: "", positioning: "", pillars: ["Edu"], platforms: [], goals: [], start_date: null, end_date: null, action_plan: "", notes: "", brand_id: null, brand_name: "", author_name: "", version: 2, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-02T00:00:00Z" };
  const versions = [{ id: "v2", version: 2, user: "Ann", created_at: "2026-01-02T00:00:00Z", snapshot: { objective: "Leads" } }, { id: "v1", version: 1, user: "Ann", created_at: "2026-01-01T00:00:00Z", snapshot: { objective: "Awareness" } }];
  mount(<StrategiesPage />, "manager", { "GET strategies/s1/versions": versions, "GET strategies/s1": s, "GET strategies": page([s]), "POST strategies/s1/versions/v1/restore": { ...s, version: 3 }, "GET links": [] });
  await userEvent.click(await screen.findByRole("button", { name: "Edit Brand strategy" }));
  const hist = await screen.findByRole("region", { name: "Version history" });
  expect(within(hist).getByText("v2")).toBeInTheDocument();
  vi.spyOn(window, "confirm").mockReturnValue(true);
  await userEvent.click(within(hist).getByRole("button", { name: "Restore" }));
  await waitFor(() => expect(calls.some((c) => c.method === "POST" && c.url.endsWith("/versions/v1/restore"))).toBe(true));
});

test("daily workspace shows every section, completes a task, and remembers a hidden section", async () => {
  const row = (id: string, title: string, extra = {}) => ({ id, type: "task", title, href: `/tasks?open=${id}`, ...extra });
  const daily = { today_tasks: [row("t1", "Send report", { due_date: "2026-01-01", priority: "high" })], reminders: [row("t2", "Call client")], pending_tasks: [], overdue_count: 2, important_notes: [row("n1", "Brand voice")], pinned_references: [], upcoming_posts: [row("e1", "P-001 Launch", { planned_date: "2026-01-02", calendar: "Q1", status: "draft" })], pending_approvals: [], new_ideas: [], active_campaigns: [], recent_research: [], recent_strategies: [] };
  const { unmount } = mount(<DailyWorkspace />, "editor", { "GET daily": daily, "GET reviews/pending": [], "PATCH tasks/t1": {} });
  expect(await screen.findByRole("heading", { name: "Today's tasks" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Good (morning|afternoon|evening), Ann$/);
  for (const h of ["Today's tasks", "Pending tasks", "Upcoming content posts", "Needs approval", "Important notes", "Pinned references", "New content ideas", "Active campaigns", "Recent research", "Recently updated strategies"]) expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("2 overdue tasks · 1 reminder due");
  expect(screen.getByRole("link", { name: "Brand voice" })).toHaveAttribute("href", "/tasks?open=n1");
  await userEvent.click(screen.getByRole("checkbox", { name: "Mark Send report done" }));
  await waitFor(() => expect(calls.find((c) => c.method === "PATCH")?.body).toEqual({ status: "completed" }));
  await userEvent.click(screen.getByRole("button", { name: "Customize" }));
  await userEvent.click(screen.getByRole("checkbox", { name: "Recent research" }));
  expect(screen.queryByRole("heading", { name: "Recent research" })).not.toBeInTheDocument();
  unmount();
  mount(<DailyWorkspace />, "editor", { "GET daily": daily, "GET reviews/pending": [] });
  await screen.findByRole("heading", { name: "Today's tasks" });
  expect(screen.queryByRole("heading", { name: "Recent research" })).not.toBeInTheDocument(); // layout persisted
});


test("every module list downloads exactly what its filters show", async () => {
  URL.createObjectURL = vi.fn(() => "blob:x"); URL.revokeObjectURL = vi.fn();
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  mount(<NotesPage />, "viewer", { "GET work-notes/export": "xlsx-bytes", "GET work-notes": page([note]) });
  await screen.findByText("Kickoff");
  await userEvent.selectOptions(screen.getByLabelText("Filter by Type"), "meeting");
  await userEvent.click(screen.getByRole("button", { name: /Download Excel/ })); // read-only roles can download too
  await waitFor(() => expect(click).toHaveBeenCalled());
  const dl = calls.find((c) => c.url.includes("/work-notes/export"))!;
  expect(dl.url).toContain("note_type=meeting");
  expect(dl.url).not.toContain("page=");
  expect(URL.createObjectURL).toHaveBeenCalled();
});
