import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { CalendarDays, Eye, EyeOff, Sparkles, Telescope } from "lucide-react";
import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Button, Card, CREDIT, ErrorNote, Field, Input, Logo } from "../../components/ui";
import { signIn } from "./hooks";

export const password = z.string().min(10, "Use at least 10 characters").max(128);

const PITCH = [
  { icon: Telescope, title: "Competitor research", text: "Track what rivals publish and what works." },
  { icon: Sparkles, title: "AI strategy", text: "Source-backed ideas to outperform them." },
  { icon: CalendarDays, title: "Content planning", text: "Turn insight into a weekly plan." },
];

function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-app-bg">
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-24 -top-24 size-72 rounded-full border-2 border-accent/15" />
        <div className="absolute -bottom-32 -right-24 size-96 rounded-full border-2 border-accent/15" />
      </div>
      <div className="relative mx-auto grid min-h-screen max-w-6xl items-center gap-5 px-4 py-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] lg:grid-cols-2 lg:gap-16 lg:px-8">
        <section>
          <Logo />
          <p className="mt-4 font-display text-[28px] font-extrabold leading-tight tracking-[-0.035em] lg:mt-10 lg:text-5xl">Outgrow your competitors.</p>
          <p className="mt-2 max-w-md text-sm text-ink-2 lg:text-base">Competitor research, AI strategy and content planning in one place.</p>
          <ul className="mt-8 hidden max-w-md gap-3 lg:grid">
            {PITCH.map(({ icon: Icon, title: t, text }) => (
              <li key={t} className="flex items-center gap-4 rounded-[20px] bg-surface p-4 shadow-card">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent-ink"><Icon className="size-[18px]" aria-hidden /></span>
                <span><span className="block font-display font-bold">{t}</span><span className="text-[13px] text-ink-2">{text}</span></span>
              </li>
            ))}
          </ul>
        </section>
        <div className="w-full max-w-md lg:justify-self-end">
          <Card className="p-6 sm:p-8">
            <h1 className="font-display text-2xl font-extrabold tracking-[-0.03em]">{title}</h1>
            {subtitle && <p className="mt-1 text-sm text-ink-2">{subtitle}</p>}
            <div className="mt-5">{children}</div>
          </Card>
          <p className="mt-4 text-center text-[13px] text-ink-2">Designed &amp; made by <strong className="font-semibold text-ink">{CREDIT}</strong></p>
        </div>
      </div>
    </main>
  );
}

const loginSchema = z.object({ email: z.email("Enter a valid email"), password: z.string().min(1, "Enter your password") });

export function LoginPage() {
  const nav = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/";
  const [show, setShow] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm({ resolver: zodResolver(loginSchema) });
  const m = useMutation({ mutationFn: (v: z.infer<typeof loginSchema>) => signIn(v.email, v.password), onSuccess: () => nav(from, { replace: true }) });
  return (
    <AuthLayout title="Sign in" subtitle="Welcome back.">
      <form onSubmit={handleSubmit((v) => m.mutate(v))} className="space-y-4" noValidate>
        <ErrorNote error={m.error} />
        <Field label="Email" error={errors.email?.message}><Input type="email" autoComplete="email" {...register("email")} /></Field>
        <Field label="Password" error={errors.password?.message}>
          <div className="relative">
            <Input type={show ? "text" : "password"} autoComplete="current-password" className="pr-12" {...register("password")} />
            <button type="button" aria-label={show ? "Hide password" : "Show password"} aria-pressed={show} onClick={() => setShow((v) => !v)}
              className="absolute right-0 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-ink-2 hover:text-accent-ink">
              {show ? <EyeOff className="size-[18px]" aria-hidden /> : <Eye className="size-[18px]" aria-hidden />}
            </button>
          </div>
        </Field>
        <p className="text-sm text-ink-2">Forgot your password, or need an account? Ask your administrator.</p>
        <Button type="submit" loading={m.isPending} className="h-[52px] w-full text-base sm:h-[52px]">Sign in</Button>
      </form>
    </AuthLayout>
  );
}
