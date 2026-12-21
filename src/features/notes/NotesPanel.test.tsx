import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, vi } from "vitest";
import { useAuth, useWorkspaceStore } from "../../store/auth";
import { NotesPanel } from "./NotesPanel";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
const ws = { id: "w1", name: "A", slug: "a", timezone: "UTC", role: "editor" };
const note = { id: "n1", kind: "note", title: "", body: "first note", url: "", created_by: "u1", author_name: "Ann", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };
const ref = { id: "n2", kind: "reference", title: "Article", body: "", url: "https://example.com/a", created_by: "u1", author_name: "Ann", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z" };

beforeEach(() => {
  useAuth.setState({ token: "t", ready: true, user: { id: "u1", email: "a@x.com", full_name: "Ann", timezone: "UTC", email_verified: true, is_super_admin: false } });
  useWorkspaceStore.setState({ id: "w1" });
});
afterEach(() => vi.restoreAllMocks());

const view = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><NotesPanel entityType="brand" entityId="b1" /></QueryClientProvider>);

test("lists notes, saves a reference with a safe external link, and posts new notes", async () => {
  const posts: unknown[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    const u = String(url);
    if (init?.method === "POST") { posts.push(JSON.parse(String(init.body))); return json({ ...ref, id: "n3" }, 201); }
    if (u.includes("/notes?")) return json([note, ref]);
    return json([ws]);
  });
  view();
  expect(await screen.findByText("first note")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("tab", { name: /References/ }));
  const link = await screen.findByRole("link", { name: /Article/ });
  expect(link).toHaveAttribute("href", "https://example.com/a");
  expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
  expect(screen.getByRole("button", { name: "Add reference" })).toBeDisabled(); // needs a link
  await userEvent.type(screen.getByLabelText("Link"), "example.com/new");
  await userEvent.click(screen.getByRole("button", { name: "Add reference" }));
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0]).toMatchObject({ entity_type: "brand", entity_id: "b1", kind: "reference", url: "example.com/new" });
});

test("viewers can read but not add or edit", async () => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => (String(url).includes("/notes?") ? json([note]) : json([{ ...ws, role: "viewer" }])));
  view();
  expect(await screen.findByText("first note")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Add note" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Delete" })).not.toBeInTheDocument();
});
