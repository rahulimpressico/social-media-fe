import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, vi } from "vitest";
import { useAuth } from "../../store/auth";
import { AdminUsers } from "./AdminUsers";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
beforeEach(() => useAuth.setState({ token: "t", ready: true, user: { id: "root", email: "r@x.com", full_name: "Root", timezone: "UTC", email_verified: true, is_super_admin: true } }));
afterEach(() => vi.restoreAllMocks());

test("super admin can add a user (validated first) and sees the request go out", async () => {
  const posts: { url: string; body: unknown }[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    const u = String(url);
    if (init?.method === "POST") { posts.push({ url: u, body: JSON.parse(String(init.body)) }); return json({ id: "n" }, 201); }
    if (u.includes("/admin/workspaces")) return json([{ id: "w1", name: "Acme" }]);
    return json({ total: 0, items: [] });
  });
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><AdminUsers /></MemoryRouter></QueryClientProvider>);
  await userEvent.click(await screen.findByRole("button", { name: /add user/i }));
  const dlg = screen.getByRole("dialog");
  await userEvent.click(within(dlg).getByRole("button", { name: "Create user" }));
  expect(await within(dlg).findByText("Enter a name")).toBeInTheDocument();
  expect(within(dlg).getByText("Use at least 10 characters")).toBeInTheDocument();
  expect(posts).toHaveLength(0);
  await userEvent.type(within(dlg).getByLabelText(/^Name/), "New Person");
  await userEvent.type(within(dlg).getByLabelText(/^Email/), "new@x.com");
  await userEvent.type(within(dlg).getByLabelText(/^Initial password/), "initial-pass-123");
  await userEvent.click(within(dlg).getByRole("button", { name: "Create user" }));
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0].url).toContain("/admin/users");
  expect(posts[0].body).toMatchObject({ email: "new@x.com", full_name: "New Person", password: "initial-pass-123", workspace_id: null });
});
