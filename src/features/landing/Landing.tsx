import clsx from "clsx";
import { ArrowRight, BarChart3, BookOpen, CalendarDays, Check, FileSpreadsheet, Layers, Sparkles, Target, Telescope, TrendingUp, Users, Wand2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { CREDIT, Logo } from "../../components/ui";

/** Fades a block in once, the first time it scrolls into view. Without IntersectionObserver (old browsers, tests) it is simply shown. */
function Reveal({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const el = ref.current;
    if (!el || on) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [on]);
  return <div ref={ref} style={{ transitionDelay: `${delay}ms` }} className={clsx("reveal", on && "is-in", className)}>{children}</div>;
}

const card = "rounded-[22px] bg-surface shadow-card";
const grad = "text-gradient-hero bg-[length:200%_auto] motion-safe:animate-shimmer";
const SIGN_IN = "/login";

function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/60 bg-panel-bg/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-8">
        <Link to="/welcome" aria-label="SocialGraph home"><Logo /></Link>
        <nav aria-label="Sections" className="ml-6 hidden items-center gap-1 md:flex">
          {[["Features", "#features"], ["AI Studio", "#studio"], ["Calendar", "#calendar"], ["How it works", "#how"]].map(([l, h]) => <a key={h} href={h} className="rounded-xl px-3.5 py-2 text-sm font-medium text-nav transition-colors hover:bg-accent-soft hover:text-accent-ink">{l}</a>)}
        </nav>
        <div className="ml-auto"><Link to={SIGN_IN} className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white shadow-cta transition hover:-translate-y-0.5 hover:bg-accent-ink">Sign in<ArrowRight className="size-4" aria-hidden /></Link></div>
      </div>
    </header>
  );
}

/** The product, drawn in HTML/CSS: a browser frame with a calendar sheet, plus floating cards that drift at different speeds. */
function HeroVisual() {
  const rows = [["Mesotherapy for hair", "Reel", "Instagram", "Done"], ["3 mistakes after transplant", "Carousel", "Instagram", "Review"], ["Myth vs fact: PRP", "Short", "YouTube", "Draft"], ["Doctor Q&A", "Reel", "TikTok", "Draft"]];
  const tone: Record<string, string> = { Done: "bg-success-bg text-success", Review: "bg-accent-soft text-accent-ink", Draft: "bg-surface-soft text-ink-2" };
  return (
    <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
      <div aria-hidden className="absolute -inset-8 -z-10 rounded-full bg-gradient-to-tr from-brand-from/25 to-brand-to/25 blur-3xl motion-safe:animate-drift" />
      <div className="rounded-[26px] bg-surface p-3 shadow-[0_30px_80px_-20px_color-mix(in_srgb,var(--color-accent)_45%,transparent)] ring-1 ring-white motion-safe:animate-float-slow [transform:perspective(1400px)_rotateY(-6deg)_rotateX(3deg)] max-lg:[transform:none]">
        <div className="flex items-center gap-1.5 px-2 pb-2.5 pt-1"><span className="size-2.5 rounded-full bg-danger/70" /><span className="size-2.5 rounded-full bg-warn" /><span className="size-2.5 rounded-full bg-pos" /><span className="ml-3 h-5 flex-1 rounded-md bg-surface-soft" /></div>
        <div className="grid grid-cols-[3rem_1fr] gap-3 rounded-2xl bg-panel-bg p-3">
          <div className="space-y-2.5">{[Layers, Target, CalendarDays, Sparkles, BookOpen].map((I, i) => <div key={i} className={clsx("grid size-10 place-items-center rounded-xl", i === 2 ? "bg-accent text-white shadow-cta" : "bg-surface text-nav-icon")}><I className="size-[18px]" aria-hidden /></div>)}</div>
          <div className="min-w-0 space-y-2.5">
            <div className="flex items-center justify-between"><p className="font-display font-bold">Harors wellness · December</p><span className="rounded-full bg-accent-soft px-2.5 py-1 text-[11px] font-semibold text-accent-ink">Spreadsheet</span></div>
            <div className="overflow-hidden rounded-xl bg-surface shadow-card">
              <div className="grid grid-cols-[1.6fr_.7fr_.9fr_.7fr] gap-2 border-b border-divider bg-surface-soft px-3 py-2 text-[11px] font-semibold text-ink-2"><span>Hook</span><span>Format</span><span>Platform</span><span>Status</span></div>
              {rows.map(([h, f, p, st], i) => (
                <div key={h} style={{ animationDelay: `${600 + i * 140}ms` }} className="grid grid-cols-[1.6fr_.7fr_.9fr_.7fr] items-center gap-2 border-b border-divider px-3 py-2.5 text-xs last:border-0 motion-safe:animate-fade-up">
                  <span className="truncate font-medium">{h}</span><span className="text-ink-2">{f}</span><span className="text-ink-2">{p}</span><span><b className={clsx("rounded-full px-2 py-0.5 text-[10px] font-semibold", tone[st])}>{st}</b></span>
                </div>))}
            </div>
            <div className="grid grid-cols-3 gap-2.5">{[["Posts planned", "28"], ["In review", "6"], ["Ready", "14"]].map(([l, v]) => <div key={l} className="rounded-xl bg-surface p-2.5 shadow-card"><p className="text-[10px] text-ink-2">{l}</p><p className="font-display text-lg font-extrabold">{v}</p></div>)}</div>
          </div>
        </div>
      </div>
      <div className="absolute -left-12 -top-12 hidden w-52 rounded-2xl bg-surface p-3.5 shadow-[0_20px_50px_-12px_color-mix(in_srgb,var(--color-accent)_40%,transparent)] motion-safe:animate-float sm:block">
        <div className="mb-2 flex items-center gap-2"><span className="grid size-[34px] place-items-center rounded-[10px] bg-brand text-white"><Wand2 className="size-4" aria-hidden /></span><p className="text-xs font-bold">Post pack ready</p></div>
        <p className="text-[11px] leading-snug text-ink-2">3 hooks, caption, hashtags and a shot list, from one request.</p>
      </div>
      <div className="absolute -right-3 bottom-10 hidden items-center gap-2.5 rounded-2xl bg-surface px-4 py-3 shadow-[0_20px_50px_-12px_color-mix(in_srgb,var(--color-accent)_40%,transparent)] motion-safe:animate-float-slow sm:flex">
        <span className="relative grid size-8 place-items-center rounded-full bg-success-bg text-success"><span className="absolute inset-0 rounded-full bg-success/40 motion-safe:animate-ping-soft" /><TrendingUp className="relative size-4" aria-hidden /></span>
        <div><p className="text-xs font-bold">Live trends</p><p className="text-[11px] text-ink-2">From Google News</p></div>
      </div>
    </div>
  );
}

function Hero() {
  return (
    <section className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 pb-20 pt-14 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pb-28 lg:pt-20">
      <div>
        <p className="inline-flex items-center gap-2 rounded-full bg-surface/80 px-3.5 py-1.5 text-xs font-semibold text-accent-ink shadow-card ring-1 ring-white motion-safe:animate-fade-up"><Sparkles className="size-3.5" aria-hidden />For social media teams and agencies</p>
        <h1 className="mt-6 font-display text-[2.6rem] font-extrabold leading-[1.04] tracking-[-0.045em] sm:text-6xl motion-safe:animate-fade-up [animation-delay:80ms]">
          Plan, create and <span className={grad}>outgrow</span> your competitors.
        </h1>
        <p className="mt-6 max-w-lg text-lg leading-relaxed text-ink-2 motion-safe:animate-fade-up [animation-delay:160ms]">SocialGraph brings competitor research, an AI content studio and a spreadsheet-style content calendar into one calm workspace. Less tab-hopping, better posts.</p>
        <div className="mt-9 flex flex-wrap items-center gap-3 motion-safe:animate-fade-up [animation-delay:240ms]">
          <Link to={SIGN_IN} className="group inline-flex h-[52px] items-center gap-2 rounded-2xl bg-accent px-7 text-base font-semibold text-white shadow-cta transition hover:-translate-y-0.5 hover:bg-accent-ink">Sign in<ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden /></Link>
          <a href="#how" className="inline-flex h-[52px] items-center rounded-2xl bg-surface px-7 text-base font-semibold text-ink shadow-card transition hover:-translate-y-0.5">See how it works</a>
        </div>
        <p className="mt-5 text-sm text-ink-2 motion-safe:animate-fade-up [animation-delay:320ms]">Accounts are created by your administrator. Nothing is ever published automatically.</p>
      </div>
      <HeroVisual />
    </section>
  );
}

const FEATURES = [
  { icon: Wand2, title: "AI Content Studio", text: "Post packs, captions, hashtags, ideas, video scripts and 7-day plans. One request each, written to sound human and fit the platform." },
  { icon: FileSpreadsheet, title: "Calendar that works like Excel", text: "Import your existing sheets, edit cells inline, add your own columns, and export a clean .xlsx whenever you need it." },
  { icon: Telescope, title: "Competitor research", text: "Research briefs, side-by-side comparisons and a 30-day plan to beat them, grounded in what is actually public." },
  { icon: Target, title: "Brand knowledge", text: "Paste a website and get a brand profile: audience, positioning, tone and themes. Every AI tool can use it." },
  { icon: BookOpen, title: "Research and references", text: "Keep notes, inspiring posts, strategies and reports in one searchable library, linked to your brands." },
  { icon: Users, title: "Built for teams", text: "Roles from viewer to owner, approvals, tasks and a media library so everyone works from the same plan." },
];

function Features() {
  return (
    <section id="features" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-16 sm:px-8 lg:py-24">
      <Reveal className="mx-auto max-w-2xl text-center"><p className="text-sm font-semibold text-accent-ink">Everything in one place</p><h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.035em] sm:text-5xl">A workspace that thinks about growth</h2><p className="mt-4 text-lg text-ink-2">The tools a social team actually uses every day, designed to feel like one product.</p></Reveal>
      <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map((f, i) => (
          <Reveal key={f.title} delay={(i % 3) * 90}>
            <article className={clsx(card, "group h-full p-7 transition duration-300 hover:-translate-y-1.5 hover:shadow-[0_28px_60px_-16px_color-mix(in_srgb,var(--color-accent)_40%,transparent)]")}>
              <span className="grid size-10 place-items-center rounded-xl bg-brand text-white shadow-cta transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-3"><f.icon className="size-[18px]" aria-hidden /></span>
              <h3 className="mt-5 font-display text-xl font-bold tracking-tight">{f.title}</h3>
              <p className="mt-2 leading-relaxed text-ink-2">{f.text}</p>
            </article>
          </Reveal>))}
      </div>
    </section>
  );
}

function Studio() {
  const points = ["Sounds like a person wrote it: no emojis, no AI buzzwords", "Platform-native rules for Instagram, LinkedIn, YouTube, TikTok and Facebook", "Optional live trends from Google News and Google Search", "One request per tool, so free AI keys go further"];
  return (
    <section id="studio" className="scroll-mt-20 mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-8 lg:grid-cols-2 lg:py-24">
      <Reveal>
        <p className="text-sm font-semibold text-accent-ink">AI Content Studio</p>
        <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.035em] sm:text-5xl">From one idea to a ready-to-post pack</h2>
        <p className="mt-4 text-lg leading-relaxed text-ink-2">Type a topic. Get three scroll-stopping hooks, the caption, hashtags, a visual plan and the right call to action.</p>
        <ul className="mt-7 space-y-3.5">{points.map((p) => <li key={p} className="flex items-start gap-3"><span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink"><Check className="size-3.5" aria-hidden /></span><span className="text-[15px]">{p}</span></li>)}</ul>
      </Reveal>
      <Reveal delay={120}>
        <div className="relative">
          <div aria-hidden className="absolute -inset-6 -z-10 rounded-[40px] bg-gradient-to-br from-brand-from/20 to-brand-to/25 blur-2xl" />
          <div className={clsx(card, "space-y-4 p-6 shadow-[0_30px_70px_-20px_color-mix(in_srgb,var(--color-accent)_40%,transparent)]")}>
            <div className="flex items-center justify-between"><p className="inline-flex items-center gap-2 text-sm font-bold"><Sparkles className="size-4 text-accent" aria-hidden />Post pack</p><span className="rounded-full bg-surface-soft px-3 py-1 text-xs text-ink-2">Example output</span></div>
            <div className="space-y-2">
              {["Your hairline did not move overnight. Here is what actually changed.", "Stop buying shampoo before you check this one thing.", "Three questions to ask before any hair transplant."].map((t, i) => (
                <p key={t} style={{ animationDelay: `${i * 160}ms` }} className="rounded-xl bg-surface-soft px-4 py-3 text-sm font-medium">{i + 1}. {t}</p>))}
            </div>
            <div className="rounded-xl bg-accent-soft/60 p-4 text-sm leading-relaxed"><p className="mb-1 text-xs font-bold text-accent-ink">Caption</p>Most people judge a result at week two. It takes months. Save this so you know what each stage should look like<span className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 bg-accent motion-safe:animate-caret" /></div>
            <div className="flex flex-wrap gap-2 text-xs font-medium text-accent-ink">{["#hairtransplant", "#hairgrowth", "#skincareindia"].map((h) => <span key={h} className="rounded-full bg-accent-soft px-3 py-1">{h}</span>)}</div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function Calendar() {
  const views = ["Spreadsheet", "Month", "Week", "Day", "Board"];
  return (
    <section id="calendar" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-16 sm:px-8 lg:py-24">
      <Reveal>
        <div className="relative overflow-hidden rounded-[32px] bg-surface p-8 shadow-card sm:p-12 lg:p-16">
          <div aria-hidden className="absolute -right-24 -top-24 size-80 rounded-full bg-gradient-to-br from-brand-from/20 to-brand-to/25 blur-3xl motion-safe:animate-drift" />
          <div className="relative grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
            <div>
              <p className="text-sm font-semibold text-accent-ink">Content Calendar</p>
              <h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.035em] sm:text-4xl">Keep your Excel. Lose the chaos.</h2>
              <p className="mt-4 leading-relaxed text-ink-2">Bring in the workbook your team already uses. Rows, blank cells, links and dropdowns stay exactly as they were. Then edit in the browser and export it back whenever you like.</p>
              <div className="mt-6 flex flex-wrap gap-2">{views.map((v, i) => <span key={v} className={clsx("rounded-full px-3.5 py-1.5 text-sm font-semibold", i === 0 ? "bg-accent text-white shadow-cta" : "bg-surface-soft text-ink-2")}>{v}</span>)}</div>
            </div>
            <div className="rounded-2xl bg-panel-bg p-4 shadow-card">
              <div className="grid grid-cols-4 gap-px overflow-hidden rounded-xl bg-border-soft text-xs">
                {["Date", "Platform", "Hook", "Status"].map((h) => <div key={h} className="bg-surface-soft px-3 py-2 font-semibold">{h}</div>)}
                {[["Dec 01", "Instagram", "Mesotherapy", "Done"], ["Dec 02", "YouTube", "Skin myths", "Draft"], ["Dec 03", "LinkedIn", "Clinic story", "Review"], ["Dec 04", "TikTok", "Q&A with doctor", "Draft"]].flatMap((r, ri) => r.map((c, ci) => (
                  <div key={`${ri}-${ci}`} className={clsx("bg-surface px-3 py-2.5", ri === 1 && ci === 2 && "relative z-10 outline outline-2 -outline-offset-2 outline-accent")}>{c}{ri === 1 && ci === 2 && <span className="ml-0.5 inline-block h-3.5 w-0.5 translate-y-0.5 bg-accent motion-safe:animate-caret" />}</div>)))}
              </div>
              <div className="mt-3 flex items-center justify-between text-xs text-ink-2"><span>Saved to your workspace</span><span className="inline-flex items-center gap-1 font-semibold text-accent-ink"><FileSpreadsheet className="size-3.5" aria-hidden />Export .xlsx</span></div>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

function How() {
  const steps = [{ icon: Target, t: "Add your brand", d: "Paste a website. SocialGraph builds a profile of your audience, tone and offer." }, { icon: Telescope, t: "Study the field", d: "Add competitors and get research briefs, comparisons and angles worth owning." }, { icon: BarChart3, t: "Plan and create", d: "Generate post packs, drop them in the calendar and keep the whole team in sync." }];
  return (
    <section id="how" className="scroll-mt-20 mx-auto max-w-6xl px-4 py-16 sm:px-8 lg:py-24">
      <Reveal className="mx-auto max-w-2xl text-center"><p className="text-sm font-semibold text-accent-ink">How it works</p><h2 className="mt-3 font-display text-3xl font-extrabold tracking-[-0.035em] sm:text-5xl">Three steps to a calmer week</h2></Reveal>
      <div className="relative mt-14 grid gap-5 md:grid-cols-3">
        <div aria-hidden className="absolute left-[16%] right-[16%] top-14 hidden h-px bg-gradient-to-r from-transparent via-accent/40 to-transparent md:block" />
        {steps.map((s, i) => (
          <Reveal key={s.t} delay={i * 120}>
            <div className={clsx(card, "relative p-7 text-center transition duration-300 hover:-translate-y-1.5")}>
              <span className="mx-auto grid size-10 place-items-center rounded-xl bg-brand text-white shadow-cta"><s.icon className="size-[18px]" aria-hidden /></span>
              <span className="absolute right-5 top-4 font-display text-3xl font-extrabold text-accent/15">0{i + 1}</span>
              <h3 className="mt-5 font-display text-xl font-bold">{s.t}</h3><p className="mt-2 text-ink-2">{s.d}</p>
            </div>
          </Reveal>))}
      </div>
    </section>
  );
}

function Cta() {
  return (
    <section className="mx-auto max-w-6xl px-4 pb-20 sm:px-8 lg:pb-28">
      <Reveal>
        <div className="relative overflow-hidden rounded-[32px] bg-brand p-10 text-center text-white shadow-[0_30px_80px_-20px_color-mix(in_srgb,var(--color-accent)_55%,transparent)] sm:p-16">
          <div aria-hidden className="absolute -left-10 -top-16 size-64 rounded-full bg-white/15 blur-3xl motion-safe:animate-drift" /><div aria-hidden className="absolute -bottom-20 right-0 size-72 rounded-full bg-white/10 blur-3xl motion-safe:animate-float-slow" />
          <h2 className="relative font-display text-3xl font-extrabold tracking-[-0.035em] sm:text-5xl">Ready to outgrow the competition?</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-lg text-white/85">Sign in with the account your administrator created for you.</p>
          <Link to={SIGN_IN} className="group relative mt-8 inline-flex h-[52px] items-center gap-2 rounded-2xl bg-white px-8 text-base font-semibold text-accent-ink shadow-card transition hover:-translate-y-0.5">Sign in<ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden /></Link>
        </div>
      </Reveal>
    </section>
  );
}

export function Landing() {
  return (
    <div className="relative min-h-screen overflow-x-clip bg-app-bg text-ink">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-0 h-[46rem] overflow-hidden">
        <div className="absolute -left-40 -top-40 size-[34rem] rounded-full bg-glow-lavender blur-3xl motion-safe:animate-drift" />
        <div className="absolute -right-32 top-10 size-[30rem] rounded-full bg-glow-pink blur-3xl motion-safe:animate-drift [animation-delay:-6s]" />
        <div className="absolute inset-0 opacity-40 [background-image:radial-gradient(color-mix(in_srgb,var(--color-accent)_30%,transparent)_1px,transparent_1px)] [background-size:26px_26px] [mask-image:linear-gradient(to_bottom,black,transparent_75%)]" />
      </div>
      <Nav />
      <main className="relative">
        <Hero /><Features /><Studio /><Calendar /><How /><Cta />
      </main>
      <footer className="relative border-t border-white/60 bg-panel-bg/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-ink-2 sm:px-8">
          <Logo /><p>Designed &amp; made by <strong className="font-semibold text-ink">{CREDIT}</strong></p><Link to={SIGN_IN} className="font-semibold text-accent-ink hover:underline">Sign in</Link>
        </div>
      </footer>
    </div>
  );
}
