import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, vi } from "vitest";
import { useAuth } from "../../store/auth";
import { CalendarDetail } from "./CalendarDetail";
import { CalendarsHome } from "./CalendarsHome";
import { ymd } from "./hooks";

const today = ymd(new Date());
const entry = (o: object = {}) => ({ id: "e1", calendar_id: "c1", calendar_name: "Q1", post_code: "P-001", planned_date: today, day: "Monday", post_type: "reel", platforms: ["instagram", "linkedin"], platform_times: { instagram: "10:00" },
  hook: "Stop scrolling", description: "", caption: "", hashtags: "", objective: "Awareness", creative_direction: "", media_ids: [], tasks: [{ id: "t", title: "Shoot", done: true }], status: "draft", updated_at: "2026-01-01T00:00:00Z", ...o });
const cal = { id: "c1", brand_id: null, brand_name: "", name: "Q1 Launch", description: "", start_date: null, end_date: null, status: "active", notes: "", posting_rules: "", requires_approval: false, entry_count: 2, done_count: 0, updated_at: "2026-01-01T00:00:00Z" };
const entries = [entry(), entry({ id: "e2", post_code: "P-002", hook: "LinkedIn only", platforms: ["linkedin"], platform_times: {}, status: "approved" })];

function mount(role: string, at = "/calendar/c1", calls: { url: string; init?: RequestInit }[] = []) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (u, init) => {
    const url = String(u);
    calls.push({ url, init });
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
    if (init?.method === "POST" || init?.method === "PATCH") return json({ ...cal, id: "c9" }, 201);
    if (url.endsWith("/entries")) return json(entries);
    if (url.endsWith("/calendars/c1")) return json(cal);
    if (url.endsWith("/calendars")) return json([cal]);
    if (url.includes("/brands")) return json([]);
    return json([{ id: "w1", name: "Acme", slug: "a", timezone: "UTC", role }]);
  });
  useAuth.setState({ token: "t", ready: true, user: { id: "u", email: "a@x.com", full_name: "A", timezone: "UTC", email_verified: true, is_super_admin: false } });
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={[at]}>
    <Routes><Route path="/calendar" element={<CalendarsHome />} /><Route path="/calendar/:id" element={<CalendarDetail />} /></Routes></MemoryRouter></QueryClientProvider>);
}
afterEach(() => vi.restoreAllMocks());

test("a calendar can be created from the UI with no file", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  mount("editor", "/calendar", calls);
  await userEvent.click((await screen.findAllByRole("button", { name: /Create new calendar/ }))[0]);
  const dlg = screen.getByRole("dialog", { name: "Create new calendar" });
  await userEvent.type(within(dlg).getByLabelText("Calendar name"), "January launch");
  await userEvent.click(within(dlg).getByRole("button", { name: "Create calendar" }));
  const post = calls.find((c) => c.init?.method === "POST")!;
  expect(post.url).toMatch(/\/calendars$/);
  expect(JSON.parse(post.init!.body as string)).toMatchObject({ name: "January launch", brand_id: null });
});

test("views switch between month, week, day and table, and filters narrow the posts", async () => {
  mount("editor");
  expect((await screen.findAllByText("Stop scrolling")).length).toBeGreaterThan(0);
  for (const v of ["Week", "Day", "Table", "Month"]) {
    await userEvent.click(screen.getByRole("button", { name: v }));
    expect(screen.getByRole("button", { name: v })).toHaveAttribute("aria-pressed", "true");
  }
  await userEvent.click(screen.getByRole("button", { name: "Table" }));
  const t = screen.getByRole("table");
  expect(within(t).getByText("P-002")).toBeInTheDocument();
  await userEvent.selectOptions(screen.getByLabelText("Filter by status"), "approved");
  expect(within(screen.getByRole("table")).queryByText("P-001")).not.toBeInTheDocument();
  expect(within(screen.getByRole("table")).getByText("P-002")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  await userEvent.selectOptions(screen.getByLabelText("Filter by platform"), "instagram");
  expect(within(screen.getByRole("table")).queryByText("P-002")).not.toBeInTheDocument();
});

test("dragging a post to another day moves it", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  mount("editor", "/calendar/c1", calls);
  await screen.findAllByText("Stop scrolling");
  const chip = screen.getAllByTitle(/P-001 · Stop scrolling/)[0];
  await waitFor(() => expect(chip).toHaveAttribute("draggable", "true")); // workspace role has loaded
  const target = new Date(); target.setDate(target.getDate() === 1 ? 2 : 1);
  const key = ymd(new Date(new Date().getFullYear(), new Date().getMonth(), target.getDate()));
  const cell = screen.getByRole("button", { name: new RegExp(`^${key},`) });
  const dt = { data: {} as Record<string, string>, setData(k: string, v: string) { this.data[k] = v; }, getData(k: string) { return this.data[k]; }, effectAllowed: "" };
  fireEvent.dragStart(chip, { dataTransfer: dt });
  fireEvent.drop(cell, { dataTransfer: dt });
  await waitFor(() => expect(calls.some((c) => c.init?.method === "PATCH")).toBe(true));
  const patch = calls.find((c) => c.init?.method === "PATCH")!;
  expect(patch.url).toMatch(/\/entries\/e1$/);
  expect(JSON.parse(patch.init!.body as string)).toEqual({ planned_date: key });
});

test("add post opens a full editor with per-platform times and posts it", async () => {
  const calls: { url: string; init?: RequestInit }[] = [];
  mount("editor", "/calendar/c1", calls);
  await userEvent.click(await screen.findByRole("button", { name: /Add post/ }));
  const dlg = screen.getByRole("dialog", { name: "New post" });
  await userEvent.click(within(dlg).getByRole("button", { name: "Facebook" }));
  await userEvent.type(within(dlg).getByLabelText("Facebook publishing time"), "09:30");
  await userEvent.type(within(dlg).getByLabelText("Opening line / Hook"), "Big news");
  for (const l of ["Content description (what to say or show)", "Caption / CTA", "Hashtags", "Purpose / Objective", "Creative direction"]) expect(within(dlg).getByLabelText(l)).toBeInTheDocument();
  await userEvent.type(within(dlg).getByLabelText("New task"), "Design cover{Enter}");
  await userEvent.click(within(dlg).getByRole("button", { name: "Add post" }));
  const body = JSON.parse(calls.find((c) => c.init?.method === "POST" && c.url.endsWith("/entries"))!.init!.body as string);
  expect(body).toMatchObject({ hook: "Big news", platforms: ["instagram", "facebook"], platform_times: { facebook: "09:30" }, status: "draft" });
  expect(body.tasks[0]).toMatchObject({ title: "Design cover", done: false });
});

test("viewers can look and export but not edit", async () => {
  mount("viewer");
  await screen.findAllByText("Stop scrolling");
  expect(screen.getByRole("button", { name: /Export/ })).toBeInTheDocument();
  for (const n of [/Add post/, /Import Excel/]) expect(screen.queryByRole("button", { name: n })).not.toBeInTheDocument();
});
