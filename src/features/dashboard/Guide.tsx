import clsx from "clsx";
import { CalendarDays, Check, Hourglass, Images, Info, LayoutDashboard, type LucideIcon, PanelTop, Search, Settings, ShieldCheck, Sparkles, StickyNote, Target, Users, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

type Feature = { name: string; icon: LucideIcon; to?: string; tagline: string; soon?: boolean; purpose: string; steps?: string[]; how: string };

// Plain-language help. Only describes what the screens do; keep in step with the app when features change.
const FEATURES: Feature[] = [
  {
    name: "Overview (this page)", icon: LayoutDashboard, to: "/", tagline: "See how competitors are doing",
    purpose: "A quick look at how your competitors are doing, and what you have planned for this week.",
    steps: ["Pick a time period at the top right: 30 days, 3 months, 6 months or 1 year.", "Read the cards. \"This week's plan\" shows the posts you planned in Content Calendar."],
    how: "The competitor cards fill up once competitor research has been done. Until then they say \"Data unavailable\". The app never shows made-up numbers.",
  },
  {
    name: "My Brands", icon: Target, to: "/brands", tagline: "Your business and its rivals",
    purpose: "Set up the business you work for, and list the competitors you want to keep an eye on.",
    steps: [
      "Click New brand and enter the brand name and its website.",
      "Open the brand and click Analyze website. The app reads your website and writes a short profile: what you sell, who it is for, and your tone.",
      "Read the profile, fix anything that is wrong, and click Save profile.",
      "Click Add competitor. Paste their Instagram, Facebook, LinkedIn or YouTube link, or just type @name for Instagram. You can add their website too.",
    ],
    how: "The app only reads public web pages that the website allows. The AI writes a first draft, and your changes are always kept. Re-analyzing never overwrites what you edited. A competitor shows \"Not researched yet\" until research is available.",
  },
  {
    name: "Notes & references", icon: StickyNote, to: "/brands", tagline: "Your thoughts and saved links",
    purpose: "Keep your own thoughts and useful links next to the thing they are about.",
    steps: ["Find the Notes & references box on a brand, a competitor, or an uploaded file.", "In Notes, write and click Add note. In References, paste a link, add a title if you like, and click Add reference.", "Use the pencil to change an entry or the bin to delete it."],
    how: "Everyone in the workspace can read them. Editors and above can add them. You can change your own, and managers can change anyone's. If the brand, competitor or file is deleted, its notes go with it.",
  },
  {
    name: "Content Calendar", icon: CalendarDays, to: "/calendar", tagline: "Plan posts ahead of time",
    purpose: "Plan your posts ahead of time, with dates, platforms and captions. This is only for planning. Nothing is ever posted for you.",
    steps: [
      "Click Create new calendar (for example one per month or per brand).",
      "Open it and click Add post. Choose the date, platform, type of post, and write the idea or caption.",
      "Switch between month, week and day views, and filter by platform or status.",
      "Move a post along as work progresses: draft, in production, in review, approved, planned, done.",
      "To add many posts at once, download the Excel template, fill it in, and click Import Excel. Export gives you a copy of the calendar.",
    ],
    how: "Everything is saved in your workspace as you go, and each calendar keeps a history of who changed what. If an Excel file has a mistake, nothing is imported and the app tells you which row to fix.",
  },
  {
    name: "AI Content Studio", icon: Sparkles, to: "/studio", tagline: "AI help with captions and ideas",
    purpose: "Quick help from AI for captions, hashtags, post ideas and content strategy drafts.",
    steps: ["Choose a helper at the top.", "Fill in the short form and click Generate.", "Copy a result, or click Add to calendar to save an idea on a date."],
    how: "The AI writes a draft from what you type. It can be wrong or generic, so always read and edit before using it. It needs an AI key, which is set in Settings.",
  },
  {
    name: "Uploads", icon: Images, to: "/media", tagline: "Images, videos, screenshots",
    purpose: "One place for the images, videos and screenshots you collect for your research and planning.",
    steps: ["Click Upload and choose files. Images up to 10 MB, videos up to 200 MB (JPEG, PNG, GIF, WebP, MP4, MOV).", "Use New folder to organize, and the search and filters to find things.", "Click a file to add tags, move it to a folder, link it to a brand, or add notes."],
    how: "Files are checked when you upload them, so only real images and videos are accepted. They stay private to your workspace.",
  },
  {
    name: "Team & Collaboration", icon: Users, to: "/team", tagline: "See your team and their roles",
    purpose: "See who works in this workspace and decide what each person can do.",
    steps: ["Open Team to see everyone in the workspace and their role.", "Change someone's role from the list, or remove them with the bin icon.", "To add a new person, ask the main administrator. They create the account and add it to your workspace."],
    how: "Owner and Admin manage people. Social Media Manager can create brands and manage the calendar. Editor can add and change content, research and notes. Viewer can only look. The owner of a workspace can't be removed.",
  },
  {
    name: "Settings", icon: Settings, to: "/settings", tagline: "Account, password, AI keys",
    purpose: "Your own account, and the workspace settings.",
    steps: ["Profile: change your name.", "Password: change it. This signs you out of other devices.", "Active sessions: see where you are signed in and sign out other devices.", "Workspace (admins): rename it. AI keys (managers and above): add the key that powers the AI features."],
    how: "AI keys: you can add one key for small jobs and one for bigger jobs. If you add only one, it is used for everything. Keys are stored securely and are never shown again.",
  },
  {
    name: "Top bar", icon: PanelTop, to: undefined, tagline: "Tools on every page",
    purpose: "Things you can use on every page.",
    steps: ["The workspace name (top left) lets you switch between workspaces, or create a new one. Agencies often keep one per client.", "The search box jumps to any page.", "The bell shows notifications. There are none yet.", "Your initial (top right) opens your account menu to sign out."],
    how: "Each workspace is separate. People and data in one workspace are never visible in another.",
  },
  {
    name: "Admin (main admin only)", icon: ShieldCheck, to: "/admin", tagline: "Manage everyone's accounts",
    purpose: "For the main administrator to look after everyone using the app.",
    steps: ["Open Admin from the left menu.", "Add user to create an account with a starting password.", "Manage lets you change a person's name, email or password, unlock them, add or remove them from workspaces, change their role, deactivate or delete them."],
    how: "If you change someone's email or password, they are signed out everywhere. There is only one main admin, and that account can't be deactivated or deleted. Every action is recorded.",
  },
  {
    name: "Coming soon", icon: Hourglass, to: undefined, tagline: "Greyed-out menu items",
    soon: true,
    purpose: "These items are in the left menu but are not ready yet, so they are greyed out.",
    steps: [
      "Competitor Research: collect and save what your competitors post, with history, so you can see changes over time.",
      "Competitor Comparison: put competitors side by side.",
      "Outperform Competitors: ideas on where you can do better than them, with the evidence behind each idea.",
      "Content Strategy: a full content plan built from your research.",
      "Research Library: all your saved research in one place.",
      "Reports: summaries you can save and share.",
    ],
    how: "They will use the brand profile and the competitors you set up now, so it is worth adding those first.",
  },
];

const KEY_POINTS = [
  "No need to connect your own social accounts",
  "Nothing is ever posted for you",
  "Missing information says \"Data unavailable\"",
  "AI results are drafts. Check them first",
];

const QUICK_START: { title: string; text: string; feature: string }[] = [
  { title: "Add your brand", text: "Enter the name and website, then let the app read your site.", feature: "My Brands" },
  { title: "Add competitors", text: "Paste their Instagram, Facebook, LinkedIn or YouTube links.", feature: "My Brands" },
  { title: "Plan your content", text: "Create a calendar and add posts by hand or from Excel.", feature: "Content Calendar" },
  { title: "Get AI help", text: "Ask the Studio for captions, hashtags and ideas.", feature: "AI Content Studio" },
];

function Block({ title, tone, children }: { title: string; tone: "plain" | "tip"; children: React.ReactNode }) {
  return (
    <section className={clsx("rounded-2xl p-4 sm:p-5", tone === "tip" ? "bg-accent-soft/70" : "bg-surface-soft")}>
      <h3 className="text-xs font-bold uppercase tracking-wider text-accent-ink">{title}</h3>
      <div className="mt-2 text-sm leading-relaxed text-ink">{children}</div>
    </section>
  );
}

function GuideDialog({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(FEATURES[0].name);
  const closeRef = useRef<HTMLButtonElement>(null);
  const detailRef = useRef<HTMLDivElement>(null);
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? FEATURES.filter((f) => [f.name, f.tagline, f.purpose, f.how, ...(f.steps ?? [])].join(" ").toLowerCase().includes(t)) : FEATURES;
  }, [q]);
  const f = shown.find((x) => x.name === sel) ?? shown[0];
  const stepsLabel = f?.soon ? "What they will do" : "How to use it";

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", key);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => { document.removeEventListener("keydown", key); document.body.style.overflow = prev; };
  }, [onClose]);

  const pick = (name: string) => { setSel(name); setQ(""); detailRef.current?.scrollTo?.({ top: 0 }); };

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-0 sm:p-6">
      <div className="absolute inset-0 bg-accent-deep/25 backdrop-blur-sm" onClick={onClose} />
      <div role="dialog" aria-modal="true" aria-label="How this app works" className="relative flex h-full w-full max-w-5xl flex-col overflow-hidden bg-panel-bg shadow-2xl sm:h-[88vh] sm:rounded-3xl">
        <header className="relative shrink-0 overflow-hidden bg-gradient-to-br from-accent-deep to-accent px-5 pb-5 pt-5 text-white sm:px-8 sm:pt-7">
          <div aria-hidden className="pointer-events-none absolute -right-10 -top-14 size-52 rounded-full bg-white/10" />
          <div aria-hidden className="pointer-events-none absolute -bottom-16 right-24 size-40 rounded-full bg-white/5" />
          <button ref={closeRef} onClick={onClose} aria-label="Close" className="absolute right-3 top-3 grid size-10 place-items-center rounded-full bg-white/15 hover:bg-white/25 sm:right-5 sm:top-5"><X className="size-5" aria-hidden /></button>
          <h2 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">How this app works</h2>
          <p className="mt-1 max-w-xl text-sm text-white/85">Research your competitors, plan your content, and get AI help, all in one place. Pick any feature below to see what it is for and how to use it.</p>
          <ul className="mt-4 flex flex-wrap gap-2">{KEY_POINTS.map((k) => <li key={k} className="flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium"><Check className="size-3.5" aria-hidden />{k}</li>)}</ul>
        </header>

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <nav aria-label="Features" className="shrink-0 border-b border-divider bg-surface md:w-72 md:overflow-y-auto md:border-b-0 md:border-r">
            <div className="relative p-3">
              <Search className="pointer-events-none absolute left-6 top-1/2 size-4 -translate-y-1/2 text-ink-2" aria-hidden />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the guide…" aria-label="Search the guide" className="h-10 w-full rounded-xl border border-border-soft bg-surface-soft pl-9 pr-3 text-sm focus:border-accent focus:bg-surface focus:outline-none focus:ring-[3px] focus:ring-accent/25" />
            </div>
            <ul className="flex gap-1.5 overflow-x-auto px-3 pb-3 md:block md:space-y-1 md:overflow-visible">
              {shown.map((x) => {
                const on = x.name === f?.name;
                return (
                  <li key={x.name} className="shrink-0 md:shrink">
                    <button onClick={() => pick(x.name)} aria-current={on ? "true" : undefined}
                      className={clsx("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors", on ? "bg-accent-soft text-accent-ink" : "hover:bg-surface-soft", x.soon && !on && "opacity-70")}>
                      <span className={clsx("grid size-9 shrink-0 place-items-center rounded-lg", on ? "bg-accent text-white" : "bg-surface-soft text-nav-icon")}><x.icon className="size-[18px]" aria-hidden /></span>
                      <span className="min-w-0"><span className="block whitespace-nowrap text-sm font-semibold md:whitespace-normal">{x.name.replace(" (this page)", "").replace(" (main admin only)", "")}</span><span className="hidden truncate text-xs text-ink-2 md:block">{x.tagline}</span></span>
                    </button>
                  </li>);
              })}
              {!shown.length && <li className="px-3 py-6 text-sm text-ink-2">Nothing matches "{q}".</li>}
            </ul>
          </nav>

          <div ref={detailRef} className="min-w-0 flex-1 overflow-y-auto p-4 sm:p-6" aria-live="polite">
            {!q && f === FEATURES[0] && (
              <section aria-label="Quick start" className="mb-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink-2">Quick start</h3>
                <ol className="mt-2 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  {QUICK_START.map((s, i) => (
                    <li key={s.title}><button onClick={() => pick(s.feature)} className="h-full w-full rounded-2xl bg-surface p-3.5 text-left shadow-card transition hover:-translate-y-0.5">
                      <span className="grid size-7 place-items-center rounded-full bg-accent text-xs font-bold text-white">{i + 1}</span>
                      <span className="mt-2 block text-sm font-semibold">{s.title}</span><span className="mt-0.5 block text-xs text-ink-2">{s.text}</span>
                    </button></li>))}
                </ol>
              </section>
            )}
            {f && (
              <article key={f.name} className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="grid size-12 place-items-center rounded-2xl bg-accent-soft text-accent-ink"><f.icon className="size-6" aria-hidden /></span>
                  <div className="min-w-0 flex-1"><h3 className="font-display text-xl font-extrabold tracking-tight">{f.name}</h3><p className="text-sm text-ink-2">{f.tagline}</p></div>
                  {f.soon ? <span className="rounded-full bg-surface-soft px-3 py-1 text-xs font-semibold text-ink-2">Not ready yet</span>
                    : f.to && <Link to={f.to} onClick={onClose} className="inline-flex h-10 items-center rounded-xl bg-accent px-4 text-sm font-semibold text-white shadow-cta hover:bg-accent-ink">Open {f.name.replace(" (this page)", "").replace(" (main admin only)", "")}</Link>}
                </div>
                <Block title="What it is for" tone="plain"><p>{f.purpose}</p></Block>
                {f.steps && (
                  <section>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-accent-ink">{stepsLabel}</h4>
                    <ol className="mt-2 space-y-2">
                      {f.steps.map((s, i) => (
                        <li key={s} className="flex gap-3 rounded-2xl bg-surface p-3.5 text-sm leading-relaxed shadow-card">
                          {f.soon ? <span aria-hidden className="mt-2 size-2 shrink-0 rounded-full bg-accent" /> : <span aria-hidden className="grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-xs font-bold text-accent-ink">{i + 1}</span>}
                          <span>{s}</span>
                        </li>))}
                    </ol>
                  </section>)}
                <Block title="How it works" tone="tip"><p>{f.how}</p></Block>
              </article>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function GuideButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} aria-label="How this app works" title="How this app works"
        className="grid size-11 shrink-0 place-items-center rounded-xl bg-surface text-accent-ink shadow-card hover:bg-accent-soft sm:size-10"><Info className="size-[18px]" aria-hidden /></button>
      {open && <GuideDialog onClose={() => setOpen(false)} />}
    </>
  );
}
