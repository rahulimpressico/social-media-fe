import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, vi } from "vitest";
import { LoginPage } from "../features/auth/pages";
import { useAuth } from "../store/auth";
import { Protected } from "./App";

const wrap = (ui: React.ReactNode, at = "/") => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <MemoryRouter initialEntries={[at]}>{ui}</MemoryRouter>
  </QueryClientProvider>
);

beforeEach(() => useAuth.setState({ token: null, user: null, ready: true }));
afterEach(() => vi.restoreAllMocks());

test("protected routes redirect anonymous users to login", () => {
  render(wrap(
    <Routes>
      <Route path="/login" element={<h1>Login screen</h1>} />
      <Route element={<Protected />}><Route path="/team" element={<h1>Team</h1>} /></Route>
    </Routes>, "/team"));
  expect(screen.getByText("Login screen")).toBeInTheDocument();
});

test("protected routes render for signed-in users", () => {
  useAuth.setState({ user: { id: "1", email: "a@x.com", full_name: "A", timezone: "UTC", email_verified: true, is_super_admin: false } });
  render(wrap(<Routes><Route element={<Protected />}><Route path="/team" element={<h1>Team</h1>} /></Route></Routes>, "/team"));
  expect(screen.getByText("Team")).toBeInTheDocument();
});

test("login form validates before calling the API", async () => {
  const fetchSpy = vi.spyOn(globalThis, "fetch");
  render(wrap(<LoginPage />));
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  expect(await screen.findByText("Enter a valid email")).toBeInTheDocument();
  expect(screen.getByText("Enter your password")).toBeInTheDocument();
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("login surfaces API errors", async () => {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ error: { code: "invalid_credentials", message: "Invalid email or password" } }), { status: 401 }));
  render(wrap(<LoginPage />));
  await userEvent.type(screen.getByLabelText("Email"), "a@x.com");
  await userEvent.type(screen.getByLabelText("Password"), "whatever-pass");
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Invalid email or password"));
});

test("login has no social or create-account entry points and can reveal the password", async () => {
  render(wrap(<LoginPage />));
  expect(screen.queryByText(/create account|google/i)).not.toBeInTheDocument();
  const pw = screen.getByLabelText("Password");
  expect(pw).toHaveAttribute("type", "password");
  await userEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(pw).toHaveAttribute("type", "text");
  expect(screen.getAllByText(/Rahul Katoch/).length).toBeGreaterThan(0);
});

test("admin route redirects anyone who is not Super Admin", async () => {
  const { SuperAdminOnly } = await import("../features/admin/AdminUsers");
  const tree = (
    <Routes><Route path="/" element={<h1>Home</h1>} /><Route path="/admin" element={<SuperAdminOnly><h1>Admin panel</h1></SuperAdminOnly>} /></Routes>
  );
  useAuth.setState({ user: { id: "1", email: "a@x.com", full_name: "A", timezone: "UTC", email_verified: true, is_super_admin: false } });
  const { unmount } = render(wrap(tree, "/admin"));
  expect(screen.queryByText("Admin panel")).not.toBeInTheDocument();
  expect(screen.getByText("Home")).toBeInTheDocument();
  unmount();
  useAuth.setState({ user: { id: "1", email: "a@x.com", full_name: "A", timezone: "UTC", email_verified: true, is_super_admin: true } });
  render(wrap(tree, "/admin"));
  expect(screen.getByText("Admin panel")).toBeInTheDocument();
});

test("visitors who are not signed in see the landing page at /, while other pages still ask them to sign in", () => {
  const routes = <Routes><Route path="/login" element={<h1>Login screen</h1>} /><Route element={<Protected />}><Route index element={<h1>Daily workspace</h1>} /><Route path="/brands" element={<h1>Brands</h1>} /></Route></Routes>;
  const { unmount } = render(wrap(routes, "/"));
  expect(screen.getByRole("heading", { level: 1, name: /outgrow your competitors/ })).toBeInTheDocument();
  expect(screen.queryByText("Daily workspace")).not.toBeInTheDocument();
  unmount();
  render(wrap(routes, "/brands"));
  expect(screen.getByText("Login screen")).toBeInTheDocument();
});
