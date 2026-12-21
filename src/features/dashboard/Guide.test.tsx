import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { GuideButton } from "./Guide";

const open = async () => {
  render(<MemoryRouter><GuideButton /></MemoryRouter>);
  await userEvent.click(screen.getByRole("button", { name: "How this app works" }));
  return screen.getByRole("dialog", { name: "How this app works" });
};

test("opens a guide with every feature in the list, and closes with Escape", async () => {
  const dlg = await open();
  const nav = within(dlg).getByRole("navigation", { name: "Features" });
  for (const n of ["Overview", "My Brands", "Content Calendar", "AI Content Studio", "Uploads", "Team & Collaboration", "Settings", "Coming soon"]) {
    expect(within(nav).getByRole("button", { name: new RegExp(n) })).toBeInTheDocument();
  }
  expect(within(dlg).getByText(/No need to connect your own social accounts/)).toBeInTheDocument();
  expect(within(dlg).getByText("Quick start")).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test("selecting a feature shows what it is for, how to use it and how it works, with a link to open it", async () => {
  const dlg = await open();
  await userEvent.click(within(dlg).getByRole("button", { name: /Content Calendar/ }));
  expect(within(dlg).getByText("What it is for")).toBeInTheDocument();
  expect(within(dlg).getByText("How to use it")).toBeInTheDocument();
  expect(within(dlg).getByText("How it works")).toBeInTheDocument();
  expect(within(dlg).getByRole("link", { name: /Open Content Calendar/ })).toHaveAttribute("href", "/calendar");
  await userEvent.click(within(dlg).getByRole("button", { name: /Coming soon/ }));
  expect(within(dlg).getByText("Not ready yet")).toBeInTheDocument();
  expect(within(dlg).getByText("What they will do")).toBeInTheDocument();
  expect(within(dlg).queryByRole("link", { name: /^Open/ })).not.toBeInTheDocument(); // nothing to open for unbuilt items
});

test("search filters the list and reports no matches", async () => {
  const dlg = await open();
  await userEvent.type(within(dlg).getByRole("searchbox", { name: "Search the guide" }), "excel");
  const nav = within(dlg).getByRole("navigation", { name: "Features" });
  expect(within(nav).getByRole("button", { name: /Content Calendar/ })).toBeInTheDocument();
  expect(within(nav).queryByRole("button", { name: /Uploads/ })).not.toBeInTheDocument();
  await userEvent.clear(within(dlg).getByRole("searchbox"));
  await userEvent.type(within(dlg).getByRole("searchbox"), "zzzzqq");
  expect(within(dlg).getByText(/Nothing matches/)).toBeInTheDocument();
});
