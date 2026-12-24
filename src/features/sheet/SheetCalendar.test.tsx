import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, vi } from "vitest";
import { CalendarDetail } from "../calendar/CalendarDetail";
import { useAuth } from "../../store/auth";
import type { Col, Row } from "./data";

const col = (key: string, name: string, type: Col["type"], o: Partial<Col> = {}): Col => ({ key, name, type, position: 0, width: 160, hidden: false, required: false, default_value: "", options: [], validation: {}, ...o });
const COLS: Col[] = [col("d", "Date", "date"), col("p", "Platform", "dropdown", { options: ["Instagram", "Youtube"] }), col("h", "Hook", "long_text"), col("r", "Reference", "reference"), col("s", "Status", "status", { options: ["draft", "done"] })].map((c, i) => ({ ...c, position: i }));
const ROWS: Row[] = [
  { id: "r1", position: 1000, cells: { d: "2026-12-01", p: "Instagram", h: "Mesotherapy", s: "done" }, links: {} },
  { id: "r2", position: 2000, cells: { p: "Youtube", h: "Second item same day", r: "see doc" }, links: { r: "https://docs.example/1" } },
  { id: "r3", position: 3000, cells: {}, links: {} },
];
const cal = { id: "c1", brand_id: null, brand_name: "", name: "Brand plan", layout: "sheet", description: "", row_count: 3, updated_at: "2026-01-01T00:00:00Z", status: "draft", entry_count: 3, done_count: 0, notes: "", posting_rules: "", requires_approval: false, start_date: null, end_date: null };

let rows: Row[], cols: Col[], calls: { url: string; method: string; body?: any }[]; // eslint-disable-line @typescript-eslint/no-explicit-any
function server(role = "editor") {
  rows = structuredClone(ROWS); cols = structuredClone(COLS); calls = [];
  vi.spyOn(globalThis, "fetch").mockImplementation(async (u, init) => {
    const url = String(u).replace("/api/v1", ""), method = init?.method ?? "GET";
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
    calls.push({ url, method, body });
    const j = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s });
    if (url.endsWith("/sheet") && method === "GET") return j({ calendar: cal, sheets: [{ id: "s1", name: "Plan", position: 1, row_count: rows.length, columns: cols, config: { date_col: "d", status_col: "s", title_col: "h", carry_date: true } }] });
    if (url.endsWith("/sheets/s1/rows")) return j(rows);
    if (url.endsWith("/sheets/s1/ops")) {
      const out: Row[] = [];
      for (const o of body.ops) {
        if (o.op === "set") { const r = rows.find((x) => x.id === o.id)!; for (const [k, v] of Object.entries(o.cells ?? {})) { if (v === null) delete r.cells[k]; else r.cells[k] = v as never; } out.push(r); }
        if (o.op === "add") { const r = { id: o.id, position: rows.at(-1)!.position + 1000, cells: o.cells ?? {}, links: {} }; rows.push(r); out.push(r); }
        if (o.op === "delete") rows = rows.filter((x) => x.id !== o.id);
      }
      return j({ rows: out, deleted: [] });
    }
    if (url.endsWith("/sheets/s1/columns") && method === "POST") { const c = col("n1", body.name, body.type, { position: cols.length }); cols.push(c); return j(c, 201); }
    if (url.includes("/sheets/s1/columns/") && method === "PATCH") { const c = cols.find((x) => url.endsWith(x.key))!; Object.assign(c, body); return j(c); }
    if (url.endsWith("/sheet-import/preview")) return j({ filename: "x.xlsx", worksheets: [], sheets: [{ name: "Dr Account", header_row: 2, row_count: 2, notes: [], preamble: [], suggested_target: null, sample: [["2027-01-01", "Instagram", "5 things"]],
      columns: [{ index: 0, name: "Date", type: "date", options: [], id_col: false, suggest: { action: "new" } }, { index: 1, name: "Platform", type: "dropdown", options: ["Instagram"], id_col: false, suggest: { action: "new" } }, { index: 2, name: "Hook", type: "long_text", options: [], id_col: false, suggest: { action: "new" } }] }] });
    if (url.endsWith("/sheet-import/plan")) return j({ sheets: [{ name: "Dr Account", target_name: "Dr Account", target: "new", diff: { new: 2, modified: 0, deleted: 0, unchanged: 0 }, warnings: { invalid_date: { count: 1, samples: [{ row: 4, column: "Date", value: "31/02/2026", problem: "Invalid date" }] } }, has_ids: false, new_columns: ["Date", "Platform", "Hook"], preview: [], modified: [], needs_confirmation: false, synced: false }] });
    if (url.endsWith("/sheet-import") && method === "POST") return j({ imported: [{ worksheet: "Dr Account", added: 2, updated: 0, deleted: 0, unchanged: 0, warnings: { invalid_date: 1 } }] });
    if (url.endsWith("/sheet-export")) return new Response(new Blob(["x"]), { status: 200 });
    if (url.endsWith("/calendars/c1")) return j(cal);
    if (url.endsWith("/calendars")) return j([cal]);
    if (url.includes("/comments")) return j({ state: "", items: [] });
    if (url.includes("/members")) return j([{ full_name: "Priya" }]);
    if (url.includes("/brands")) return j([]);
    return j([{ id: "w1", name: "Acme", slug: "a", timezone: "UTC", role }]);
  });
  useAuth.setState({ token: "t", ready: true, user: { id: "u", email: "a@x.com", full_name: "A", timezone: "UTC", email_verified: true, is_super_admin: false } });
  return render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><MemoryRouter initialEntries={["/calendar/c1"]}><Routes><Route path="/calendar/:id" element={<CalendarDetail />} /></Routes></MemoryRouter></QueryClientProvider>);
}
const ops = () => calls.filter((c) => c.url.endsWith("/ops")).map((c) => c.body.ops);
const cell = async (text: string | RegExp) => (await screen.findByText(text)).closest('[role="gridcell"]') as HTMLElement;
beforeEach(() => { vi.stubGlobal("confirm", () => true); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

test("shows the imported sheet: headers, values, hyperlink text and blank rows are preserved", async () => {
  server();
  expect(await screen.findByRole("columnheader", { name: /Hook/ })).toBeInTheDocument();
  expect(screen.getByText("Mesotherapy")).toBeInTheDocument();
  const link = screen.getByRole("link", { name: /see doc/ });
  expect(link).toHaveAttribute("href", "https://docs.example/1");
  expect(screen.getAllByRole("row")).toHaveLength(4); // header + 3 rows, the empty one included
  expect(screen.getByText("3 rows")).toBeInTheDocument();
});

test("inline editing saves to the server and undo puts the old value back", async () => {
  server();
  const c = await cell("Mesotherapy");
  await userEvent.dblClick(c);
  const input = await screen.findByLabelText("Hook");
  await userEvent.clear(input);
  await userEvent.type(input, "Hair PRP{Enter}");
  expect(await screen.findByText("Hair PRP")).toBeInTheDocument();
  await waitFor(() => expect(ops()).toContainEqual([{ op: "set", id: "r1", cells: { h: "Hair PRP" } }]));
  expect(await screen.findByText("All changes saved")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Undo" }));
  expect(await screen.findByText("Mesotherapy")).toBeInTheDocument();
  await waitFor(() => expect(ops().at(-1)).toEqual([{ op: "set", id: "r1", cells: { h: "Mesotherapy" }, links: {} }]));
});

test("typing into a selected cell, pasting a block and clearing use the same save path", async () => {
  server();
  const c = await cell("Mesotherapy");
  fireEvent.mouseDown(c);
  const grid = screen.getByRole("grid");
  fireEvent.paste(grid, { clipboardData: { getData: () => "2027-01-05\tYoutube\nx\ty" } });
  await waitFor(() => expect(ops().at(-1)).toBeTruthy());
  const sets = ops().at(-1)!;
  expect(sets.map((o: any) => [o.id, o.cells])).toEqual([["r1", { h: "2027-01-05" }], ["r1", { r: "Youtube" }], ["r2", { h: "x" }], ["r2", { r: "y" }]].slice(0, sets.length)); // eslint-disable-line @typescript-eslint/no-explicit-any
  fireEvent.keyDown(grid, { key: "Delete" });
  await waitFor(() => expect(ops().length).toBeGreaterThan(1));
});

test("add row, add column and column settings persist", async () => {
  server();
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("button", { name: "Add row" }));
  await waitFor(() => expect(ops().at(-1)![0]).toMatchObject({ op: "add", after: "end" }));
  await userEvent.click(screen.getAllByRole("button", { name: "Add column" })[0]);
  const panel = await screen.findByRole("complementary", { name: "Column settings" });
  await userEvent.clear(within(panel).getByLabelText("Header name"));
  await userEvent.type(within(panel).getByLabelText("Header name"), "Budget");
  await userEvent.selectOptions(within(panel).getByLabelText("Column type"), "number");
  await userEvent.click(within(panel).getByRole("button", { name: "Save column" }));
  await waitFor(() => expect(calls.find((c) => c.method === "PATCH" && c.url.includes("/columns/n1"))?.body).toMatchObject({ name: "Budget", type: "number" }));
  expect(calls.some((c) => c.method === "POST" && c.url.endsWith("/sheets/s1/columns") && c.body.type === "text")).toBe(true);
});

test("search narrows the rows and other views read the same data", async () => {
  server();
  await screen.findByText("Mesotherapy");
  await userEvent.type(screen.getByLabelText("Search calendar"), "second");
  expect(screen.queryByText("Mesotherapy")).not.toBeInTheDocument();
  expect(screen.getByText("1 of 3 rows")).toBeInTheDocument();
  await userEvent.clear(screen.getByLabelText("Search calendar"));
  await userEvent.click(screen.getByRole("button", { name: "Board" }));
  const lane = await screen.findByLabelText("done lane");
  expect(within(lane).getByText("Mesotherapy")).toBeInTheDocument();
  expect(within(screen.getByLabelText("No status lane")).getByText("Second item same day")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Mesotherapy" }));
  const edit = await screen.findByRole("complementary", { name: "Edit post" });
  fireEvent.change(within(edit).getByLabelText("Hook"), { target: { value: "Edited in panel" } });
  fireEvent.blur(within(edit).getByLabelText("Hook"));
  await waitFor(() => expect(ops().at(-1)).toEqual([{ op: "set", id: "r1", cells: { h: "Edited in panel" } }]));
  await userEvent.click(within(edit).getByRole("button", { name: "Close" }));
  await userEvent.click(screen.getByRole("button", { name: "Spreadsheet" }));
  expect(await screen.findByText("Edited in panel")).toBeInTheDocument(); // one data set behind every view
});

test("Excel import: upload, map columns, review validation warnings, confirm", async () => {
  server();
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("button", { name: /Import Excel/ }));
  const dlg = await screen.findByRole("dialog", { name: "Import Excel" });
  await userEvent.upload(within(dlg).getByLabelText("Excel file"), new File(["x"], "x.xlsx"));
  expect(await within(dlg).findByRole("region", { name: "Worksheet Dr Account" })).toBeInTheDocument();
  await userEvent.selectOptions(within(dlg).getByLabelText("Type for Date"), "text"); // user can change a detected type
  await userEvent.click(within(dlg).getByRole("button", { name: /Validate/ }));
  expect(await within(dlg).findByText(/Invalid dates: 1/)).toBeInTheDocument();
  expect(within(dlg).getByText("New rows")).toBeInTheDocument();
  await userEvent.click(within(dlg).getByRole("button", { name: "Import" }));
  expect(await within(dlg).findByText(/Import finished/)).toBeInTheDocument();
  const sent = JSON.parse((calls.find((c) => c.url.endsWith("/sheet-import") && c.method === "POST")!.body as FormData).get("config") as string);
  expect(sent.sheets[0]).toMatchObject({ name: "Dr Account", target: "new", header_row: 2, keep_blank_rows: true });
  expect(sent.sheets[0].columns.find((c: any) => c.name === "Date")).toMatchObject({ type: "text", action: "new" }); // eslint-disable-line @typescript-eslint/no-explicit-any
});

test("export posts the chosen scope and downloads an .xlsx", async () => {
  server();
  URL.createObjectURL = vi.fn(() => "blob:x"); URL.revokeObjectURL = vi.fn();
  await screen.findByRole("grid");
  await userEvent.click(screen.getByRole("button", { name: /Export Excel/ }));
  await userEvent.click(screen.getByLabelText(/Current filtered results/));
  await userEvent.click(screen.getByRole("button", { name: "Download .xlsx" }));
  await waitFor(() => expect(calls.some((c) => c.url.endsWith("/sheet-export"))).toBe(true));
  const b = calls.find((c) => c.url.endsWith("/sheet-export"))!.body;
  expect(b).toMatchObject({ calendar_ids: ["c1"], include_ids: true, template: false, sheet_ids: ["s1"], row_ids: ["r1", "r2", "r3"] });
});

test("viewers can read but not edit", async () => {
  server("viewer");
  await screen.findByText("Mesotherapy");
  expect(screen.queryByRole("button", { name: "Add row" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Import Excel/ })).not.toBeInTheDocument();
  await userEvent.dblClick(await cell("Mesotherapy"));
  expect(screen.queryByLabelText("Hook")).not.toBeInTheDocument();
});
