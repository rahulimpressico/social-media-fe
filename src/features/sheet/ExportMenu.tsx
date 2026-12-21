import { Download } from "lucide-react";
import { useState } from "react";
import { Button, ErrorNote, Popover } from "../../components/ui";
import { download } from "../../services/api";
import { useCurrentWorkspace } from "../workspace/hooks";
import type { Tab } from "./data";
import { Label, tb } from "./toolbar";
import type { Selection } from "./Grid";

const slug = (s: string) => s.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "calendar";

export function ExportMenu({ calId, calName, tab, shownIds, selection, others }: { calId: string; calName: string; tab: Tab; shownIds: string[]; selection: Selection; others: { id: string; name: string }[] }) {
  const { ws } = useCurrentWorkspace();
  const [rowScope, setRowScope] = useState<"all" | "filtered" | "selected">("all");
  const [colScope, setColScope] = useState<"all" | "visible" | "selected">("all");
  const [sheetScope, setSheetScope] = useState<"current" | "all">("current");
  const [ids, setIds] = useState(true);
  const [extra, setExtra] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const go = async (template: boolean) => {
    setBusy(true); setErr(null);
    const json = {
      calendar_ids: [calId, ...extra], include_ids: ids, template,
      sheet_ids: sheetScope === "current" && !extra.length ? [tab.id] : undefined,
      row_ids: template ? undefined : rowScope === "filtered" ? shownIds : rowScope === "selected" ? selection.rows : undefined,
      column_keys: colScope === "visible" ? tab.columns.filter((c) => !c.hidden).map((c) => c.key) : colScope === "selected" ? selection.cols : undefined,
    };
    try { await download(`/workspaces/${ws!.id}/sheet-export`, `${slug(calName)}${template ? "-template" : ""}.xlsx`, { method: "POST", json }); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const radio = <T extends string>(label: string, v: T, set: (x: T) => void, opts: [T, string][]) => (
    <fieldset className="space-y-1.5"><legend className="mb-0.5 text-xs font-semibold uppercase tracking-wide text-ink-2">{label}</legend>{opts.map(([o, t]) => <label key={o} className="flex items-center gap-2 text-sm"><input type="radio" name={label} checked={v === o} onChange={() => set(o)} />{t}</label>)}</fieldset>
  );
  return (
    <Popover align="right" trigger={({ toggle }) => <button type="button" aria-label="Export Excel" title="Export Excel" onClick={toggle} className={tb}><Download className="size-4" aria-hidden /><Label>Export Excel</Label></button>}>
      {() => (
        <div className="w-80 max-w-[calc(100vw-2rem)] space-y-4 p-4">
          {radio("Rows", rowScope, setRowScope, [["all", "All rows"], ["filtered", `Current filtered results (${shownIds.length})`], ["selected", `Selected rows (${selection.rows.length})`]])}
          {radio("Columns", colScope, setColScope, [["all", "All columns"], ["visible", "Visible columns only"], ["selected", `Selected columns (${selection.cols.length})`]])}
          {radio("Worksheets", sheetScope, setSheetScope, [["current", `This worksheet (${tab.name})`], ["all", "All worksheets"]])}
          {others.length > 0 && <fieldset className="space-y-1.5"><legend className="mb-0.5 text-xs font-semibold uppercase tracking-wide text-ink-2">Also include calendars</legend>{others.map((o) => <label key={o.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={extra.includes(o.id)} onChange={(e) => setExtra(e.target.checked ? [...extra, o.id] : extra.filter((x) => x !== o.id))} /><span className="truncate">{o.name}</span></label>)}</fieldset>}
          <label className="flex items-start gap-2 text-xs"><input type="checkbox" checked={ids} onChange={(e) => setIds(e.target.checked)} className="mt-0.5" /><span>Add a hidden <code>_ID</code> column so a re-import can tell new, changed and removed rows apart.</span></label>
          <ErrorNote error={err} />
          <div className="flex gap-2"><Button className="flex-1 whitespace-nowrap" loading={busy} onClick={() => go(false)}>Download .xlsx</Button><Button className="flex-1 whitespace-nowrap" variant="secondary" disabled={busy} onClick={() => go(true)}>Blank template</Button></div>
        </div>
      )}
    </Popover>
  );
}
