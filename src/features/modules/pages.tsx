import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Bookmark, CalendarPlus, Download, ExternalLink, Lightbulb, Paperclip, Pin, Star, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button, ErrorNote, Field, Input, Modal, Select } from "../../components/ui";
import { api, download } from "../../services/api";
import { ymd } from "../calendar/hooks";
import { useCurrentWorkspace } from "../workspace/hooks";
import type { FieldDef } from "./fields";
import { cap, PLATFORMS } from "./hooks";
import { ResourcePage, type Config, type Ctx, type Item } from "./ResourcePage";

const opts = (xs: readonly string[]): [string, string][] => xs.map((x) => [x, cap(x)]);
const snippet = (md: string, n = 140) => { const t = md.replace(/[#>*`_-]|\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\s+/g, " ").trim(); return t.length > n ? `${t.slice(0, n)}…` : t; };
const Chip = ({ children, tone = "soft" }: { children: React.ReactNode; tone?: "soft" | "warn" | "ok" | "bad" }) => <span className={clsx("rounded-full px-2.5 py-0.5 text-xs font-medium", { soft: "bg-accent-soft text-accent-ink", warn: "bg-surface-soft text-ink-2", ok: "bg-success-bg text-success", bad: "bg-surface-soft text-danger" }[tone])}>{children}</span>;
const Tags = ({ tags }: { tags: string[] }) => tags?.length ? <div className="mt-2 flex flex-wrap gap-1">{tags.map((t) => <span key={t} className="rounded-full bg-surface-soft px-2 py-0.5 text-xs text-ink-2">#{t}</span>)}</div> : null;
const Title = ({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) => <div className="flex items-start justify-between gap-2"><h2 className="font-display text-base font-bold leading-snug tracking-[-0.01em]">{children}</h2>{right}</div>;
function Toggle({ on, label, icon: Icon, onClick, disabled }: { on: boolean; label: string; icon: typeof Star; onClick: () => void; disabled?: boolean }) {
  return <button type="button" aria-pressed={on} aria-label={label} disabled={disabled} onClick={onClick} className={clsx("grid size-11 shrink-0 place-items-center rounded-xl hover:bg-accent-soft disabled:opacity-60", on ? "text-warn" : "text-ink-2")}><Icon className={clsx("size-5", on && "fill-current")} aria-hidden /></button>;
}
const f = (key: string, label: string, type: FieldDef["type"], extra: Partial<FieldDef> = {}): FieldDef => ({ key, label, type, ...extra });

// ---------------- Notes & Documentation ----------------
const NOTE_TYPES = ["personal", "brand", "competitor", "meeting", "research", "client_feedback"];
export const notesConfig: Config = {
  title: "Notes & Documentation", description: "Meeting notes, research notes and client feedback. Personal notes are visible only to you.", singular: "note", path: "work-notes", link: "note", writeRole: "editor",
  emptyHint: "Write your first note. Use the toolbar for headings, lists and links.", defaultSort: "updated_at",
  sorts: [["updated_at", "Last updated"], ["created_at", "Date created"], ["title", "Title"]],
  filters: [{ key: "note_type", label: "Type", options: opts(NOTE_TYPES) }, { key: "pinned", label: "Pinned", options: [["true", "Pinned"]] }, { key: "favourite", label: "Favourites", options: [["true", "Favourites"]] }, { key: "brand_id", label: "Brand", brand: true }],
  defaults: { title: "", note_type: "personal", category: "", brand_id: "", competitor_id: "", tags: [], body: "", pinned: false, favourite: false },
  fields: [f("title", "Title", "text", { required: true, max: 200 }), f("note_type", "Type", "select", { half: true, options: opts(NOTE_TYPES) }), f("category", "Category", "text", { half: true, max: 60, placeholder: "e.g. Onboarding" }),
    f("brand_id", "Brand", "brand", { half: true }), f("competitor_id", "Competitor", "competitor", { half: true }), f("tags", "Tags", "tags"), f("body", "Note", "rich", { richRows: 10, max: 20000 }),
    f("pinned", "Pin this note", "bool", { half: true }), f("favourite", "Mark as favourite", "bool", { half: true })],
  card: (n, c) => (<>
    <Title right={<span className="flex shrink-0"><Toggle on={n.pinned} label={`${n.pinned ? "Unpin" : "Pin"} ${n.title}`} icon={Pin} disabled={!c.canWrite} onClick={() => c.patch(n, { pinned: !n.pinned })} /><Toggle on={n.favourite} label={`${n.favourite ? "Unfavourite" : "Favourite"} ${n.title}`} icon={Star} disabled={!c.canWrite} onClick={() => c.patch(n, { favourite: !n.favourite })} /></span>}>{n.title}</Title>
    <div className="mt-1 flex flex-wrap gap-1.5"><Chip>{cap(n.note_type)}</Chip>{n.category && <Chip tone="warn">{n.category}</Chip>}{n.brand_name && <Chip tone="warn">{n.brand_name}</Chip>}{n.competitor_name && <Chip tone="warn">vs {n.competitor_name}</Chip>}</div>
    <p className="mt-2 text-sm text-ink-2">{snippet(n.body) || "Empty note"}</p><Tags tags={n.tags} />
  </>),
};

// ---------------- Reference Library ----------------
const REF_PLATFORMS = ["instagram", "facebook", "linkedin", "youtube", "tiktok", "website", "article", "image", "design", "other"];
const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
function MakeIdea({ item }: { item: Item }) {
  const { ws } = useCurrentWorkspace();
  const nav = useNavigate();
  const m = useMutation({ mutationFn: () => api<{ href: string }>(`/workspaces/${ws!.id}/references/${item.id}/to-idea`, { method: "POST" }), onSuccess: (r) => nav(r.href) });
  return <><Button variant="ghost" loading={m.isPending} aria-label={`Make idea from ${item.title}`} onClick={() => m.mutate()}><Lightbulb className="size-4" aria-hidden />Make idea</Button>{m.isError && <span role="alert" className="text-xs text-danger">{(m.error as Error).message}</span>}</>;
}
export const referencesConfig: Config = {
  title: "Reference Library", description: "Save posts, videos, articles and creative references. Turn any of them into a content idea.", singular: "reference", path: "references", link: "reference", writeRole: "editor",
  emptyHint: "Paste a post, video or article link, or upload a screenshot.", defaultSort: "created_at",
  emptyTitle: "No references yet", emptyIcon: <Bookmark className="size-[18px]" />, emptyChips: ["Posts", "Videos", "Articles", "Screenshots"], emptySecondary: "Upload screenshot",
  sorts: [["created_at", "Date saved"], ["updated_at", "Last updated"], ["title", "Title"]],
  filters: [{ key: "platform", label: "Platform", options: opts(REF_PLATFORMS) }, { key: "favourite", label: "Bookmarks", options: [["true", "Bookmarked"]] }, { key: "brand_id", label: "Brand", brand: true }],
  defaults: { title: "", url: "", platform: "instagram", description: "", observations: "", category: "", tags: [], favourite: false, brand_id: "", competitor_id: "", media_id: null },
  fields: [f("title", "Title", "text", { required: true, max: 200 }), f("url", "URL", "url", { placeholder: "https://instagram.com/reel/…", max: 1000 }), f("platform", "Platform", "select", { half: true, options: opts(REF_PLATFORMS) }), f("category", "Category", "text", { half: true, max: 60, placeholder: "e.g. Hooks, Product launch" }),
    f("brand_id", "Associated brand", "brand", { half: true }), f("competitor_id", "Associated competitor", "competitor", { half: true }), f("tags", "Tags", "tags"), f("description", "Description", "textarea", { max: 4000 }),
    f("observations", "My observations", "rich", { richRows: 5, max: 8000, hint: "What works here? What would you copy or avoid?" }), f("media_id", "Image or screenshot", "media"), f("favourite", "Bookmark this reference", "bool")],
  card: (r, c) => (<>
    <Title right={<Toggle on={r.favourite} label={`${r.favourite ? "Remove bookmark from" : "Bookmark"} ${r.title}`} icon={Star} disabled={!c.canWrite} onClick={() => c.patch(r, { favourite: !r.favourite })} />}>{r.title}</Title>
    <div className="mt-1 flex flex-wrap gap-1.5"><Chip>{cap(r.platform)}</Chip>{r.category && <Chip tone="warn">{r.category}</Chip>}{r.brand_name && <Chip tone="warn">{r.brand_name}</Chip>}{r.competitor_name && <Chip tone="warn">vs {r.competitor_name}</Chip>}{r.media_id && <Chip tone="warn">Image</Chip>}</div>
    {r.url && <a href={r.url} target="_blank" rel="noreferrer noopener" className="mt-2 inline-flex min-h-8 max-w-full items-center gap-1 truncate text-sm font-medium text-accent-ink hover:underline"><ExternalLink className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{host(r.url)}</span></a>}
    <p className="mt-1 text-sm text-ink-2">{snippet(r.observations || r.description)}</p><Tags tags={r.tags} /><p className="mt-2 text-xs text-ink-2">Saved {new Date(r.created_at).toLocaleDateString()}</p>
  </>),
  actions: (r) => <MakeIdea item={r} />,
};

// ---------------- Strategy Management ----------------
const STRAT_TYPES = ["brand", "social", "competitor", "monthly", "campaign", "platform"], STRAT_STATUS = ["draft", "active", "completed", "archived"];
export const strategiesConfig: Config = {
  title: "Strategy Management", description: "Write and maintain strategies by hand. Every save keeps a version you can restore.", singular: "strategy", path: "strategies", link: "strategy", writeRole: "manager", versioned: true,
  emptyHint: "Start with a brand or social media strategy. Managers and above can create strategies.", defaultSort: "updated_at",
  sorts: [["updated_at", "Last updated"], ["created_at", "Date created"], ["name", "Name"], ["start_date", "Start date"]],
  filters: [{ key: "strategy_type", label: "Type", options: opts(STRAT_TYPES) }, { key: "status", label: "Status", options: opts(STRAT_STATUS) }, { key: "brand_id", label: "Brand", brand: true }],
  defaults: { name: "", strategy_type: "social", status: "draft", brand_id: "", objective: "", description: "", target_audience: "", positioning: "", pillars: [], platforms: [], goals: [], start_date: "", end_date: "", action_plan: "", notes: "" },
  fields: [f("name", "Strategy name", "text", { required: true, max: 200 }), f("strategy_type", "Type", "select", { half: true, options: opts(STRAT_TYPES) }), f("status", "Status", "select", { half: true, options: opts(STRAT_STATUS) }),
    f("brand_id", "Brand", "brand", { half: true }), f("objective", "Objective", "text", { half: true, max: 1000 }), f("start_date", "Start date", "date", { half: true }), f("end_date", "End date", "date", { half: true }),
    f("description", "Description", "textarea", { max: 8000 }), f("target_audience", "Target audience", "textarea", { half: true, max: 2000 }), f("positioning", "Brand positioning", "textarea", { half: true, max: 2000 }),
    f("pillars", "Content pillars", "list", { placeholder: "Add a pillar and press Enter" }), f("platforms", "Platforms", "platforms"), f("goals", "Goals and KPIs", "goals"),
    f("action_plan", "Action plan", "rich", { richRows: 8, max: 8000 }), f("notes", "Notes", "rich", { richRows: 5, max: 8000 })],
  card: (s) => (<>
    <Title right={<Chip tone={s.status === "active" ? "ok" : "warn"}>{cap(s.status)}</Chip>}>{s.name}</Title>
    <div className="mt-1 flex flex-wrap gap-1.5"><Chip>{cap(s.strategy_type)}</Chip>{s.brand_name && <Chip tone="warn">{s.brand_name}</Chip>}<Chip tone="warn">v{s.version}</Chip></div>
    {s.objective && <p className="mt-2 text-sm"><span className="font-medium">Objective:</span> {s.objective}</p>}
    {s.pillars?.length > 0 && <div className="mt-2 flex flex-wrap gap-1">{s.pillars.map((p: string) => <span key={p} className="rounded-full bg-surface-soft px-2 py-0.5 text-xs">{p}</span>)}</div>}
    {(s.start_date || s.end_date) && <p className="mt-2 text-xs text-ink-2">{s.start_date ?? "…"} → {s.end_date ?? "…"}</p>}
  </>),
};

// ---------------- Content Ideas Bank ----------------
const IDEA_STATUS = ["new", "shortlisted", "planned", "used", "rejected"], FORMATS = ["reel", "carousel", "image", "story", "video", "text", "other"];
function AddToCalendar({ idea, onDone }: { idea: Item; onDone: () => void }) {
  const { ws } = useCurrentWorkspace();
  const nav = useNavigate();
  const cals = useQuery({ queryKey: ["calendars", ws?.id], queryFn: () => api<{ id: string; name: string }[]>(`/workspaces/${ws!.id}/calendars`), enabled: !!ws });
  const [open, setOpen] = useState(false);
  const [cal, setCal] = useState(""), [date, setDate] = useState(ymd(new Date(Date.now() + 864e5)));
  const m = useMutation({ mutationFn: () => api<{ href: string }>(`/workspaces/${ws!.id}/ideas/${idea.id}/to-calendar`, { method: "POST", json: { calendar_id: cal || cals.data![0].id, planned_date: date } }), onSuccess: (r) => { onDone(); nav(r.href); } });
  return (<>
    <Button variant="ghost" aria-label={`Add ${idea.title} to calendar`} onClick={() => setOpen(true)}><CalendarPlus className="size-4" aria-hidden />Add to calendar</Button>
    {open && <Modal title="Add idea to calendar" onClose={() => setOpen(false)}>
      {!cals.data?.length ? <p className="text-sm">Create a calendar first. <Link to="/calendar" className="font-semibold text-accent-ink underline">Open Content Calendar</Link></p> : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); m.mutate(); }}>
          <p className="text-sm text-ink-2">Everything on the idea (hook, description, creative notes, tags and linked references) is carried over. Nothing to retype.</p>
          <Field label="Calendar"><Select value={cal || cals.data[0].id} onChange={(e) => setCal(e.target.value)}>{cals.data.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Date"><Input type="date" required value={date} onChange={(e) => setDate(e.target.value)} /></Field>
          <ErrorNote error={m.error} /><div className="text-right"><Button type="submit" loading={m.isPending}>Create post</Button></div>
        </form>)}
    </Modal>}
  </>);
}
export const ideasConfig: Config = {
  title: "Content Ideas Bank", description: "Capture ideas, shortlist the best ones, and turn them into calendar posts in one click.", singular: "idea", path: "ideas", link: "idea", writeRole: "editor",
  emptyHint: "Add your first idea, or save one from the Reference Library.", defaultSort: "updated_at",
  sorts: [["updated_at", "Last updated"], ["created_at", "Date created"], ["title", "Title"], ["priority", "Priority"]],
  filters: [{ key: "status", label: "Status", options: opts(IDEA_STATUS) }, { key: "platform", label: "Platform", options: opts(PLATFORMS) }, { key: "format", label: "Format", options: opts(FORMATS) }, { key: "priority", label: "Priority", options: opts(["low", "medium", "high"]) }, { key: "brand_id", label: "Brand", brand: true }],
  defaults: { title: "", description: "", platform: "instagram", format: "reel", pillar: "", hook: "", creative_instructions: "", priority: "medium", tags: [], status: "new", brand_id: "" },
  fields: [f("title", "Title", "text", { required: true, max: 200 }), f("description", "Description", "textarea", { max: 4000 }), f("platform", "Platform", "select", { half: true, options: opts(PLATFORMS) }), f("format", "Content format", "select", { half: true, options: opts(FORMATS) }),
    f("pillar", "Content pillar", "text", { half: true, max: 120 }), f("priority", "Priority", "select", { half: true, options: opts(["low", "medium", "high"]) }), f("status", "Status", "select", { half: true, options: opts(IDEA_STATUS) }), f("brand_id", "Brand", "brand", { half: true }),
    f("hook", "Hook / opening line", "text", { max: 300 }), f("creative_instructions", "Creative instructions", "textarea", { max: 4000 }), f("tags", "Tags", "tags")],
  card: (i, c) => (<>
    <Title right={<Chip tone={i.priority === "high" ? "bad" : "warn"}>{cap(i.priority)}</Chip>}>{i.title}</Title>
    <div className="mt-1 flex flex-wrap gap-1.5"><Chip>{cap(i.platform)}</Chip><Chip tone="warn">{cap(i.format)}</Chip>{i.pillar && <Chip tone="warn">{i.pillar}</Chip>}{i.brand_name && <Chip tone="warn">{i.brand_name}</Chip>}</div>
    {i.hook && <p className="mt-2 text-sm italic">“{i.hook}”</p>}<p className="mt-1 text-sm text-ink-2">{snippet(i.description)}</p><Tags tags={i.tags} />
    <label className="mt-3 flex items-center gap-2 text-xs text-ink-2">Status<Select aria-label={`Status of ${i.title}`} compact className="w-36" disabled={!c.canWrite} value={i.status} onChange={(e) => c.patch(i, { status: e.target.value })}>{IDEA_STATUS.map((s) => <option key={s} value={s}>{cap(s)}</option>)}</Select></label>
  </>),
  actions: (i, c) => c.canWrite && i.status !== "rejected" ? <AddToCalendar idea={i} onDone={c.refresh} /> : null,
};

// ---------------- Tasks & Work Management ----------------
const today = () => ymd(new Date());
function group(items: Item[]) {
  const t = today();
  const open = items.filter((i) => i.status !== "completed");
  return [
    { title: "Overdue", items: open.filter((i) => i.due_date && i.due_date < t) },
    { title: "Due today", items: open.filter((i) => i.due_date === t) },
    { title: "Upcoming", items: open.filter((i) => i.due_date && i.due_date > t) },
    { title: "No due date", items: open.filter((i) => !i.due_date) },
    { title: "Completed", items: items.filter((i) => i.status === "completed") },
  ];
}
export const tasksConfig: Config = {
  title: "Tasks & Work Management", description: "Your work for the day, plus everything the team is doing. Link tasks to campaigns, strategies and posts.", singular: "task", path: "tasks", link: "task", writeRole: "editor",
  emptyHint: "Create a task and assign it to a teammate.", defaultSort: "due_date", sortOrder: "asc", group, pageSize: 100,
  scopes: [{ label: "My tasks", params: { assignee: "me" } }, { label: "All tasks", params: {} }],
  sorts: [["due_date", "Due date"], ["priority", "Priority"], ["updated_at", "Last updated"], ["title", "Title"]],
  filters: [{ key: "status", label: "Status", options: opts(["pending", "in_progress", "completed"]) }, { key: "priority", label: "Priority", options: opts(["low", "medium", "high"]) }, { key: "due", label: "Due", options: [["overdue", "Overdue"], ["today", "Today"], ["upcoming", "Upcoming"], ["none", "No date"]] }, { key: "brand_id", label: "Brand", brand: true }],
  defaults: { title: "", description: "", assignee_id: "", due_date: "", priority: "medium", category: "", status: "pending", reminder_at: "", brand_id: "" },
  fields: [f("title", "Task", "text", { required: true, max: 200 }), f("description", "Description", "textarea", { max: 4000 }), f("assignee_id", "Assigned to", "member", { half: true }), f("due_date", "Due date", "date", { half: true }),
    f("priority", "Priority", "select", { half: true, options: opts(["low", "medium", "high"]) }), f("status", "Status", "select", { half: true, options: opts(["pending", "in_progress", "completed"]) }),
    f("category", "Category", "text", { half: true, max: 60, placeholder: "e.g. Design, Approvals" }), f("brand_id", "Brand", "brand", { half: true }), f("reminder_at", "Reminder", "datetime", { hint: "Shown in your Daily Workspace once it is due." })],
  card: (t, c) => {
    const overdue = t.status !== "completed" && t.due_date && t.due_date < today();
    return (
      <div className="flex gap-2">
        <input type="checkbox" aria-label={`Mark ${t.title} ${t.status === "completed" ? "not done" : "done"}`} className="mt-1 size-5 shrink-0 accent-accent" checked={t.status === "completed"} disabled={!c.canWrite} onChange={() => c.patch(t, { status: t.status === "completed" ? "pending" : "completed" })} />
        <div className="min-w-0 flex-1">
          <h2 className={clsx("font-display text-base font-bold leading-snug", t.status === "completed" && "text-ink-2 line-through")}>{t.title}</h2>
          <div className="mt-1 flex flex-wrap gap-1.5"><Chip tone={t.status === "in_progress" ? "ok" : "warn"}>{cap(t.status)}</Chip><Chip tone={t.priority === "high" ? "bad" : "warn"}>{cap(t.priority)}</Chip>{t.category && <Chip tone="warn">{t.category}</Chip>}{t.brand_name && <Chip tone="warn">{t.brand_name}</Chip>}</div>
          <p className="mt-2 text-xs text-ink-2">{t.assignee_name || "Unassigned"}{t.due_date && <span className={clsx(overdue && "font-semibold text-danger")}> · Due {t.due_date}{overdue ? " (overdue)" : ""}</span>}{t.reminder_at && ` · Reminder ${new Date(t.reminder_at).toLocaleString()}`}</p>
        </div>
      </div>
    );
  },
};

// ---------------- Campaign Management ----------------
const CAMP_STATUS = ["planning", "active", "paused", "completed"];
export const campaignsConfig: Config = {
  title: "Campaign Management", description: "Plan campaigns, link their posts, tasks and strategy, and track progress from the work that is actually done.", singular: "campaign", path: "campaigns", link: "campaign", writeRole: "manager", versioned: true,
  emptyHint: "Create a campaign, then link its tasks, posts and strategy from the editor. Managers and above can create campaigns.", defaultSort: "updated_at",
  sorts: [["updated_at", "Last updated"], ["created_at", "Date created"], ["name", "Name"], ["start_date", "Start date"]],
  filters: [{ key: "status", label: "Status", options: opts(CAMP_STATUS) }, { key: "brand_id", label: "Brand", brand: true }],
  defaults: { name: "", brand_id: "", status: "planning", objective: "", description: "", target_audience: "", start_date: "", end_date: "", budget_notes: "", platforms: [] },
  fields: [f("name", "Campaign name", "text", { required: true, max: 200 }), f("brand_id", "Brand", "brand", { half: true }), f("status", "Progress status", "select", { half: true, options: opts(CAMP_STATUS) }), f("objective", "Objective", "text", { max: 1000 }),
    f("description", "Description", "textarea", { max: 8000 }), f("target_audience", "Target audience", "textarea", { max: 2000 }), f("start_date", "Start date", "date", { half: true }), f("end_date", "End date", "date", { half: true }),
    f("platforms", "Platforms", "platforms"), f("budget_notes", "Budget notes", "textarea", { max: 2000 })],
  card: (c) => {
    const pct = c.tasks_total ? Math.round((c.tasks_done / c.tasks_total) * 100) : 0;
    return (<>
      <Title right={<Chip tone={c.status === "active" ? "ok" : "warn"}>{cap(c.status)}</Chip>}>{c.name}</Title>
      <div className="mt-1 flex flex-wrap gap-1.5">{c.brand_name && <Chip tone="warn">{c.brand_name}</Chip>}{c.platforms?.map((p: string) => <Chip key={p}>{cap(p)}</Chip>)}</div>
      {c.objective && <p className="mt-2 text-sm">{c.objective}</p>}
      {(c.start_date || c.end_date) && <p className="mt-1 text-xs text-ink-2">{c.start_date ?? "…"} → {c.end_date ?? "…"}</p>}
      <div className="mt-3"><div className="mb-1 flex justify-between text-xs text-ink-2"><span>{c.tasks_done}/{c.tasks_total} tasks done · {c.posts} linked post{c.posts === 1 ? "" : "s"}</span><span>{pct}%</span></div>
        <div role="progressbar" aria-label={`${c.name} progress`} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-surface-soft"><div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} /></div></div>
    </>);
  },
};

// ---------------- Research Library ----------------
const RES_KINDS = ["report", "competitor_observation", "industry", "article", "document"];
const fmtSize = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1e3))} KB`);
function ResearchFile({ item, refresh, canWrite }: { item: Item; refresh: () => void; canWrite: boolean }) {
  const { ws } = useCurrentWorkspace();
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const base = `/workspaces/${ws!.id}/research/${item.id}/file`;
  const done = () => { qc.invalidateQueries({ queryKey: ["research"] }); refresh(); };
  const up = useMutation({ mutationFn: (file: File) => { const fd = new FormData(); fd.append("file", file); return api(base, { method: "POST", body: fd }); }, onSuccess: done });
  const rm = useMutation({ mutationFn: () => api(base, { method: "DELETE" }), onSuccess: done });
  const dl = useMutation({ mutationFn: () => download(base, item.file_name) });
  return (
    <section aria-label="Attached file" className="rounded-2xl bg-surface-soft p-4">
      <h3 className="mb-2 flex items-center gap-2 font-display font-bold"><Paperclip className="size-4" aria-hidden />Attached file</h3>
      <ErrorNote error={up.error ?? rm.error ?? dl.error} />
      {item.file_name ? <div className="flex flex-wrap items-center gap-2"><span className="min-w-0 flex-1 truncate text-sm font-medium">{item.file_name} <span className="font-normal text-ink-2">· {fmtSize(item.file_size)}</span></span>
        <Button variant="secondary" loading={dl.isPending} onClick={() => dl.mutate()}><Download className="size-4" aria-hidden />Download</Button>{canWrite && <Button variant="danger" loading={rm.isPending} onClick={() => confirm("Remove the attached file?") && rm.mutate()}><Trash2 className="size-4" aria-hidden />Remove</Button>}</div>
        : <p className="text-sm text-ink-2">No file attached. PDF, DOCX or XLSX up to 15 MB.</p>}
      {canWrite && <><input ref={input} type="file" hidden aria-label="Research file" accept=".pdf,.docx,.xlsx" onChange={(e) => { const file = e.target.files?.[0]; if (file) up.mutate(file); e.target.value = ""; }} />
        <Button className="mt-2" variant="secondary" loading={up.isPending} onClick={() => input.current?.click()}><Upload className="size-4" aria-hidden />{item.file_name ? "Replace file" : "Upload file"}</Button></>}
    </section>
  );
}
export const researchConfig: Config = {
  title: "Research Library", description: "Reports, competitor observations, industry research and articles, with files, sources and full history.", singular: "research item", path: "research", link: "research", writeRole: "editor", versioned: true,
  emptyHint: "Save your first report or observation. You can attach a PDF, DOCX or Excel file after saving.", defaultSort: "updated_at",
  sorts: [["updated_at", "Last updated"], ["created_at", "Date saved"], ["title", "Title"]],
  filters: [{ key: "kind", label: "Type", options: opts(RES_KINDS) }, { key: "brand_id", label: "Brand", brand: true }],
  defaults: { title: "", kind: "report", category: "", brand_id: "", competitor_id: "", tags: [], source_urls: [], summary: "", observations: "" },
  fields: [f("title", "Title", "text", { required: true, max: 200 }), f("kind", "Type", "select", { half: true, options: opts(RES_KINDS) }), f("category", "Category", "text", { half: true, max: 60 }),
    f("brand_id", "Brand", "brand", { half: true }), f("competitor_id", "Competitor", "competitor", { half: true }), f("tags", "Tags", "tags"), f("source_urls", "Source URLs", "urls"),
    f("summary", "Findings / summary", "rich", { richRows: 10, max: 20000 }), f("observations", "My observations", "textarea", { max: 8000 })],
  card: (r) => (<>
    <Title right={r.file_name && <Paperclip className="size-4 shrink-0 text-ink-2" aria-label="Has attached file" />}>{r.title}</Title>
    <div className="mt-1 flex flex-wrap gap-1.5"><Chip>{cap(r.kind)}</Chip>{r.category && <Chip tone="warn">{r.category}</Chip>}{r.brand_name && <Chip tone="warn">{r.brand_name}</Chip>}{r.competitor_name && <Chip tone="warn">vs {r.competitor_name}</Chip>}{r.source_urls?.length > 0 && <Chip tone="warn">{r.source_urls.length} source{r.source_urls.length === 1 ? "" : "s"}</Chip>}</div>
    <p className="mt-2 text-sm text-ink-2">{snippet(r.summary)}</p><Tags tags={r.tags} />
  </>),
  editorExtra: (item, c) => <ResearchFile item={item} refresh={c.refresh} canWrite={c.canWrite} />,
};

export const NotesPage = () => <ResourcePage cfg={notesConfig} />;
export const ReferencesPage = () => <ResourcePage cfg={referencesConfig} />;
export const StrategiesPage = () => <ResourcePage cfg={strategiesConfig} />;
export const IdeasPage = () => <ResourcePage cfg={ideasConfig} />;
export const TasksPage = () => <ResourcePage cfg={tasksConfig} />;
export const CampaignsPage = () => <ResourcePage cfg={campaignsConfig} />;
export const ResearchPage = () => <ResourcePage cfg={researchConfig} />;
export type { Ctx };
