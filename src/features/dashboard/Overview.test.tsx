import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { Drawer } from "../../components/ui";
import { EngagementChart, FormatDonut } from "./charts";
import { Overview } from "./Overview";
import { CompetitorLeaderboard, PlatformStatCards } from "./panels";

const wrap = (ui: React.ReactNode) => <QueryClientProvider client={new QueryClient()}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>;

test("with no research data every card says Data unavailable", () => {
  render(wrap(<Overview />));
  expect(screen.getByRole("heading", { name: "Competitor statistics" })).toBeInTheDocument();
  expect(screen.getAllByText("Data unavailable").length).toBeGreaterThanOrEqual(7);
});

test("range tabs behave as a toggle group", async () => {
  render(wrap(<Overview />));
  const tabs = within(screen.getByRole("group", { name: "Date range" }));
  expect(tabs.getByRole("button", { name: "30 days" })).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(tabs.getByRole("button", { name: "6 months" }));
  expect(tabs.getByRole("button", { name: "6 months" })).toHaveAttribute("aria-pressed", "true");
  expect(tabs.getByRole("button", { name: "30 days" })).toHaveAttribute("aria-pressed", "false");
});

test("selecting a format updates the donut centre", async () => {
  render(<FormatDonut formats={[{ format: "Carousels", share: 40 }, { format: "Reels", share: 35 }, { format: "Images", share: 25 }]} />);
  expect(screen.getAllByText("40%").length).toBe(2); // centre + list row
  await userEvent.click(screen.getByRole("button", { name: /Reels/ }));
  expect(screen.getAllByText("35%").length).toBe(2); // centre + list row
  expect(screen.getByRole("button", { name: /Reels/ })).toHaveAttribute("aria-pressed", "true");
});

test("chart exposes a text summary", () => {
  render(<EngagementChart points={[{ label: "Jan", value: 300 }, { label: "Feb", value: 700 }, { label: "Mar", value: 500 }]} />);
  expect(screen.getByRole("img")).toHaveAccessibleName(/Peak 700 in Feb/);
  expect(screen.getByText("700 interactions / post")).toBeInTheDocument();
});

test("platform cards render real values and flag missing ones", () => {
  render(<PlatformStatCards data={[{ platform: "instagram", posts: 120, delta: -2.5, series: [1, 2, 3] }]} />);
  expect(within(screen.getByRole("region", { name: "Instagram" })).getByText("120")).toBeInTheDocument();
  expect(within(screen.getByRole("region", { name: "YouTube" })).getByText("Data unavailable")).toBeInTheDocument();
});

test("leaderboard is an accessible table", () => {
  render(<CompetitorLeaderboard data={[{ competitor: "Acme", posts: 10, share: 12.5, change: null }]} />);
  expect(screen.getAllByRole("columnheader")).toHaveLength(4);
  expect(screen.getByRole("rowheader", { name: "Acme" })).toBeInTheDocument();
  expect(screen.getByText("Data unavailable")).toBeInTheDocument();
});

function DrawerHost() {
  const [open, setOpen] = useState(false);
  return <><button onClick={() => setOpen(true)}>open</button>{open && <Drawer label="Menu" onClose={() => setOpen(false)}><a href="#a">A</a><a href="#b">B</a></Drawer>}</>;
}

test("drawer traps focus, locks scroll, closes on Esc and restores focus", async () => {
  render(<DrawerHost />);
  const opener = screen.getByRole("button", { name: "open" });
  await userEvent.click(opener);
  expect(screen.getByRole("dialog", { name: "Menu" })).toBeInTheDocument();
  expect(document.body.style.overflow).toBe("hidden");
  expect(screen.getByRole("link", { name: "A" })).toHaveFocus();
  await userEvent.tab(); await userEvent.tab();
  expect(screen.getByRole("link", { name: "A" })).toHaveFocus(); // wrapped, did not escape
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(document.body.style.overflow).toBe("");
  expect(opener).toHaveFocus();
});
