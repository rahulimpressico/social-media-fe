import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, vi } from "vitest";
import { useAuth, useWorkspaceStore } from "../../store/auth";
import { BrandsPage } from "./BrandsPage";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const ws = { id: "w1", name: "Acme", slug: "acme", timezone: "UTC", role: "manager" };

beforeEach(() => {
  useAuth.setState({ token: "t", ready: true, user: { id: "u1", email: "a@x.com", full_name: "A", timezone: "UTC", email_verified: true, is_super_admin: false } });
  useWorkspaceStore.setState({ id: "w1" });
});
afterEach(() => vi.restoreAllMocks());

const renderPage = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter><BrandsPage /></MemoryRouter></QueryClientProvider>);

test("shows an empty state, validates, and creates a brand", async () => {
  const calls: string[] = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    const u = String(url), method = init?.method ?? "GET";
    calls.push(`${method} ${u}`);
    if (u.endsWith("/workspaces")) return json([ws]);
    if (u.endsWith("/brands") && method === "GET") return json([]);
    if (u.endsWith("/brands") && method === "POST") return json({ id: "b1", name: "Acme", website: "https://acme.test", industry: "", description: "", competitor_count: 0, profile_status: "empty" }, 201);
    return json({}, 404);
  });
  renderPage();
  expect(await screen.findByText("No brands yet")).toBeInTheDocument();
  await userEvent.click((await screen.findAllByRole("button", { name: /new brand|create brand/i }))[0]);
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Create brand" }));
  expect(await screen.findByText("Enter a brand name")).toBeInTheDocument(); // validated client-side, no request sent
  expect(calls.some((c) => c.startsWith("POST"))).toBe(false);
  await userEvent.type(screen.getByLabelText(/^Brand name/), "Acme");
  await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Create brand" }));
  await waitFor(() => expect(calls.some((c) => c.startsWith("POST") && c.endsWith("/workspaces/w1/brands"))).toBe(true));
});
