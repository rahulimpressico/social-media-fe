import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Landing } from "./Landing";

test("the landing page presents the product and every call to action goes to sign in", () => {
  render(<MemoryRouter><Landing /></MemoryRouter>);
  expect(screen.getByRole("heading", { level: 1, name: /Plan, create and outgrow your competitors/ })).toBeInTheDocument();
  for (const h of ["A workspace that thinks about growth", "From one idea to a ready-to-post pack", "Keep your Excel. Lose the chaos.", "Three steps to a calmer week"]) expect(screen.getByRole("heading", { name: h })).toBeInTheDocument();
  const signIns = screen.getAllByRole("link", { name: /^Sign in/ });
  expect(signIns.length).toBeGreaterThanOrEqual(3);
  signIns.forEach((a) => expect(a).toHaveAttribute("href", "/login"));
  expect(screen.getByRole("navigation", { name: "Sections" })).toBeInTheDocument();
  expect(screen.getByText(/Nothing is ever published automatically/)).toBeInTheDocument(); // honest about what the product does
});
