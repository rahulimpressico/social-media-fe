import clsx from "clsx";
import { Sparkles, BarChart3, BookOpen, CalendarDays, Check, ChevronsUpDown, ShieldCheck, Images, LogOut, Menu, Plus, Search, Settings, Target, Telescope, Users, X, type LucideIcon, Home, NotebookPen, Bookmark, Compass, Lightbulb, Megaphone, ListChecks } from "lucide-react";
import { useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useSignOut } from "../../features/auth/hooks";
import { ROLE_LABEL, useCurrentWorkspace } from "../../features/workspace/hooks";
import { useAuth, useWorkspaceStore } from "../../store/auth";
import { NotificationsBell } from "../../features/collab/Notifications";
import { CREDIT, Drawer, Logo, menuItem, Popover } from "../ui";

type NavItem = { label: string; icon: LucideIcon; to?: string; end?: boolean; group: string; match?: string };
/** Items without `to` belong to modules that are not built yet; they render as disabled. */
export const NAV: NavItem[] = [
  { to: "/", label: "Daily Workspace", icon: Home, end: true, group: "" },
  { to: "/calendar", label: "Content Calendar", icon: CalendarDays, group: "Plan" },
  { to: "/campaigns", label: "Campaigns", icon: Megaphone, group: "Plan" },
  { to: "/strategies", label: "Strategy", icon: Compass, group: "Plan" },
  { to: "/ideas", label: "Content Ideas", icon: Lightbulb, group: "Create" },
  { to: "/studio", label: "AI Studio", icon: Sparkles, group: "Create" },
  { to: "/media", label: "Media Library", icon: Images, group: "Create" },
  { to: "/competitors/research", match: "/competitors", label: "Competitors", icon: Telescope, group: "Research" },
  { to: "/references", label: "Reference Library", icon: Bookmark, group: "Research" },
  { to: "/research", label: "Research Library", icon: BookOpen, group: "Research" },
  { to: "/notes", label: "Notes & Docs", icon: NotebookPen, group: "Research" },
  { to: "/brands", label: "My Brands", icon: Target, group: "Brands" },
  { to: "/tasks", label: "Tasks", icon: ListChecks, group: "Team" },
  { to: "/team", label: "Team", icon: Users, group: "Team" },
  { to: "/overview", label: "Reports", icon: BarChart3, group: "Insights" },
  { to: "/settings", label: "Settings", icon: Settings, group: "Account" },
];
const ADMIN_NAV: NavItem = { to: "/admin", label: "Admin", icon: ShieldCheck, group: "Account" };


const initial = (s: string) => s.trim().charAt(0).toUpperCase();
const iconBtn = "grid size-[2.625rem] shrink-0 place-items-center rounded-xl text-ink-2 hover:bg-accent-soft hover:text-accent-ink";

/** `always` shows labels (drawer); otherwise labels collapse to an icon rail below xl. */
function Sidebar({ always, onNavigate }: { always?: boolean; onNavigate?: () => void }) {
  const loc = useLocation();
  const isAdmin = useAuth((s) => s.user?.is_super_admin);
  const items = isAdmin ? [...NAV, ADMIN_NAV] : NAV;
  const text = always ? "" : "sr-only xl:not-sr-only";
  const row = clsx("flex h-11 items-center gap-3.5 rounded-xl text-sm", always ? "px-3.5" : "justify-center px-0 xl:justify-start xl:px-3.5");
  return (
    <>
      <nav aria-label="Main" className="scroll-thin min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 [mask-image:linear-gradient(to_bottom,black_calc(100%-2rem),transparent)]">
        <ul className="space-y-1">
          {items.map(({ to, label, icon: Icon, end, group, match }, i) => (
            <li key={label}>
              {group && group !== items[i - 1]?.group && <p className={clsx("px-3.5 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-nav-icon", !always && "hidden xl:block")}>{group}</p>}
              {group && group !== items[i - 1]?.group && !always && <hr aria-hidden className="mx-2 my-2 border-divider xl:hidden" />}
              {to ? (
                <NavLink to={to} end={end} onClick={onNavigate} title={label}
                  className={({ isActive }) => clsx(row, "transition-colors", (match ? loc.pathname.startsWith(match) : isActive) ? "bg-accent-soft font-semibold text-accent-ink" : "font-medium text-nav hover:bg-surface-soft [&_svg]:text-nav-icon")}>
                  <Icon className="size-4 flex-none" aria-hidden />
                  <span className={clsx(text, "whitespace-nowrap")}>{label}</span>
                </NavLink>
              ) : (
                <span aria-disabled="true" title={`${label} (coming soon)`} className={clsx(row, "cursor-not-allowed font-medium text-nav/60")}>
                  <Icon className="size-4 flex-none text-nav-icon/60" aria-hidden />
                  <span className={clsx(text, "whitespace-nowrap")}>{label}</span>
                  <span className="sr-only">(coming soon)</span>
                  <span aria-hidden className={clsx("ml-auto rounded-full bg-surface-soft px-2 py-0.5 text-[11px] text-ink-2", always ? "" : "hidden xl:inline")}>Soon</span>
                </span>
              )}
            </li>
          ))}
        </ul>
      </nav>
      <div className={clsx("mx-4 mb-4 mt-2 shrink-0 rounded-2xl bg-surface-soft p-4 text-[13px] text-ink-2", !always && "hidden xl:block")}>
        Designed &amp; made by <strong className="font-semibold text-ink">{CREDIT}</strong>
      </div>
    </>
  );
}

function WorkspaceSwitcher() {
  const { ws, workspaces } = useCurrentWorkspace();
  const setId = useWorkspaceStore((s) => s.set);
  const nav = useNavigate();
  return (
    <Popover trigger={({ toggle }) => (
      <button onClick={toggle} className="flex h-11 items-center gap-2 rounded-xl px-2 hover:bg-accent-soft md:-ml-2" aria-label="Switch workspace">
        <span className="grid size-7 place-items-center rounded-lg bg-accent text-xs font-semibold text-white">{ws ? initial(ws.name) : "?"}</span>
        <span className="hidden max-w-40 truncate text-sm font-medium lg:inline">{ws?.name}</span>
        <ChevronsUpDown className="hidden size-3.5 text-ink-2 sm:block" aria-hidden />
      </button>
    )}>
      {(close) => (<>
        <p className="px-2.5 py-1.5 text-xs font-medium text-ink-2">Workspaces</p>
        {workspaces?.map((w) => (
          <button key={w.id} className={menuItem} onClick={() => { setId(w.id); close(); nav("/"); }}>
            <span className="grid size-5 place-items-center rounded bg-accent-soft text-[11px] font-semibold text-accent-ink">{initial(w.name)}</span>
            <span className="flex-1 truncate">{w.name}</span>
            {w.id === ws?.id && <Check className="size-4 text-accent" aria-hidden />}
          </button>
        ))}
        <div className="my-1 border-t border-divider" />
        <button className={menuItem} onClick={() => { close(); nav("/workspaces/new"); }}><Plus className="size-4" aria-hidden />New workspace</button>
      </>)}
    </Popover>
  );
}

/** Global search currently covers pages; content/campaign search lands with those modules. On < md it collapses to an icon. */
function GlobalSearch() {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const isAdmin = useAuth((s) => s.user?.is_super_admin);
  const hits = q ? [...NAV, ...(isAdmin ? [ADMIN_NAV] : [])].filter((n) => n.to && n.label.toLowerCase().includes(q.toLowerCase())) : [];
  const done = () => { setQ(""); setOpen(false); };
  const go = (to: string) => { done(); nav(to); };
  return (
    <>
      <button className={clsx(iconBtn, "md:hidden")} aria-label="Search pages" aria-expanded={open} onClick={() => setOpen(true)}><Search className="size-[18px]" aria-hidden /></button>
      <div className={clsx("relative w-full max-w-search", open ? "absolute inset-0 z-10 flex items-center gap-2 bg-panel-bg px-3 md:static md:block md:bg-transparent md:px-0" : "hidden md:block")}>
        <Search className="pointer-events-none absolute left-6 top-1/2 size-4 -translate-y-1/2 text-ink-2 md:left-3.5" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} autoFocus={open}
          onKeyDown={(e) => { if (e.key === "Enter" && hits[0]) go(hits[0].to!); if (e.key === "Escape") done(); }}
          placeholder="Jump to a page…" aria-label="Search pages"
          className="h-control w-full rounded-xl border border-border-soft bg-surface pl-10 pr-3 text-base placeholder:text-ink-2/70 focus:border-accent focus:outline-none focus:ring-[3px] focus:ring-accent/25 md:text-sm" />
        {open && <button className={clsx(iconBtn, "md:hidden")} aria-label="Close search" onClick={done}><X className="size-[18px]" aria-hidden /></button>}
        {q && (
          <ul className="absolute left-3 right-3 top-full z-30 mt-1.5 rounded-2xl border border-border-soft bg-surface p-1 shadow-card md:left-0 md:right-0">
            {hits.length ? hits.map((h) => <li key={h.to}><button className={clsx(menuItem, "min-h-11")} onClick={() => go(h.to!)}><h.icon className="size-4" aria-hidden />{h.label}</button></li>) : <li className="px-2.5 py-2 text-sm text-ink-2">No pages match</li>}
          </ul>
        )}
      </div>
    </>
  );
}

export function AppShell() {
  const [drawer, setDrawer] = useState(false);
  const user = useAuth((s) => s.user)!;
  const { ws } = useCurrentWorkspace();
  const signOut = useSignOut();
  const closeDrawer = () => setDrawer(false);

  return (
    <div className="p-3 md:p-5 xl:p-7">
      <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -left-28 -top-28 size-[30rem] rounded-full bg-glow-lavender blur-[80px]" />
        <div className="absolute -bottom-32 -right-24 size-[32rem] rounded-full bg-glow-pink blur-[70px]" />
      </div>
      <div className="relative flex min-h-[calc(100vh-1.5rem)] rounded-[32px] border border-white/80 bg-white/50 shadow-card backdrop-blur-xl md:min-h-[calc(100vh-2.5rem)] xl:min-h-[calc(100vh-3.5rem)]">
        <aside className="sticky top-5 hidden bg-white/[.72] md:rounded-l-[32px] h-[calc(100vh-2.5rem)] w-[76px] shrink-0 flex-col self-start md:flex xl:top-7 xl:h-[calc(100vh-3.5rem)] xl:w-[280px]">
          <div className="flex h-16 shrink-0 items-center justify-center px-4 xl:justify-start xl:px-7"><Logo className="[&>span:last-child]:sr-only xl:[&>span:last-child]:not-sr-only" /></div>
          <Sidebar />
        </aside>

        {drawer && (
          <Drawer label="Main menu" onClose={closeDrawer}>
            <div className="flex h-16 shrink-0 items-center justify-between pl-7 pr-3"><Logo /><button aria-label="Close menu" className={iconBtn} onClick={closeDrawer}><X className="size-[18px]" aria-hidden /></button></div>
            <Sidebar always onNavigate={closeDrawer} />
          </Drawer>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="relative border-b border-divider">
            <div className="mx-auto flex w-full max-w-page flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-8">
              <div className="flex shrink-0 items-center gap-1">
                <button className={clsx(iconBtn, "-ml-3 md:hidden")} aria-label="Open menu" onClick={() => setDrawer(true)}><Menu className="size-[18px]" aria-hidden /></button>
                <WorkspaceSwitcher />
              </div>
              <div className="flex min-w-0 flex-1 basis-0 justify-end md:basis-40 md:justify-center"><GlobalSearch /></div>
              <div className="flex shrink-0 items-center gap-1 sm:gap-2">
                <Link to="/workspaces/new" aria-label="New workspace" title="New workspace" className={clsx(iconBtn, "bg-accent-soft text-accent-ink")}><Plus className="size-[18px]" aria-hidden /></Link>
                <NotificationsBell btn={iconBtn} />
                <Popover align="right" trigger={({ toggle }) => (
                  <button onClick={toggle} aria-label="Account menu" className="flex h-11 items-center gap-2 rounded-full bg-surface pr-1 shadow-card md:pr-3">
                    <span className="grid size-11 place-items-center rounded-full bg-accent-soft text-sm font-semibold text-accent-ink md:ml-1 md:size-9">{initial(user.full_name)}</span>
                    <span className="hidden max-w-32 truncate text-sm font-medium lg:inline">{user.full_name}</span>
                  </button>
                )}>
                  {(close) => (<>
                    <div className="px-2.5 py-2"><p className="truncate text-sm font-medium">{user.full_name}</p><p className="truncate text-xs text-ink-2">{user.email}</p>{ws && <p className="mt-1 text-xs text-ink-2">{(ROLE_LABEL[ws.role as keyof typeof ROLE_LABEL] ?? ws.role)}</p>}</div>
                    <div className="my-1 border-t border-divider" />
                    <Link to="/settings" className={menuItem} onClick={close}><Settings className="size-4" aria-hidden />Settings</Link>
                    <button className={menuItem} onClick={() => { close(); signOut(); }}><LogOut className="size-4" aria-hidden />Sign out</button>
                  </>)}
                </Popover>
              </div>
            </div>
          </header>
          <main className="mx-auto w-full max-w-page flex-1 px-4 pb-10 pt-7 sm:px-8"><Outlet /></main>
        </div>
      </div>
    </div>
  );
}
