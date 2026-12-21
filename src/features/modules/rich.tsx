import clsx from "clsx";
import { Bold, Heading, Italic, Link as LinkIcon, List, ListOrdered, Quote } from "lucide-react";
import { Fragment, useLayoutEffect, useRef, useState, type ReactNode } from "react";

/** Safe markdown subset rendered as React elements (never innerHTML), so stored text can't inject markup or scripts. */
const INLINE = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)\s]+\))/g;
const safeUrl = (u: string) => (/^https?:\/\//i.test(u) ? u : null);

function inline(text: string, key: string): ReactNode[] {
  return text.split(INLINE).map((p, i) => {
    const k = `${key}-${i}`;
    if (/^\*\*[^*]+\*\*$/.test(p)) return <strong key={k}>{p.slice(2, -2)}</strong>;
    if (/^\*[^*]+\*$/.test(p)) return <em key={k}>{p.slice(1, -1)}</em>;
    if (/^`[^`]+`$/.test(p)) return <code key={k} className="rounded bg-surface-soft px-1 text-[0.9em]">{p.slice(1, -1)}</code>;
    const m = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(p);
    if (m) { const href = safeUrl(m[2]); return href ? <a key={k} href={href} target="_blank" rel="noreferrer noopener" className="font-medium text-accent-ink underline">{m[1]}</a> : <Fragment key={k}>{m[1]}</Fragment>; }
    return <Fragment key={k}>{p}</Fragment>;
  });
}

export function Markdown({ text, className }: { text: string; className?: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const out: ReactNode[] = [];
  for (let i = 0; i < lines.length; ) {
    const l = lines[i], k = `b${i}`;
    let m: RegExpExecArray | null;
    if (!l.trim()) { i++; continue; }
    if ((m = /^(#{1,3})\s+(.*)$/.exec(l))) { const H = (["h2", "h3", "h4"] as const)[m[1].length - 1]; out.push(<H key={k} className="mb-1 mt-3 font-display font-bold">{inline(m[2], k)}</H>); i++; }
    else if (/^>\s?/.test(l)) { const q: string[] = []; while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, "")); out.push(<blockquote key={k} className="my-2 border-l-4 border-accent/40 pl-3 text-ink-2">{inline(q.join(" "), k)}</blockquote>); }
    else if (/^\s*[-*]\s+/.test(l)) { const it: string[] = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) it.push(lines[i++].replace(/^\s*[-*]\s+/, "")); out.push(<ul key={k} className="my-2 list-disc space-y-0.5 pl-6">{it.map((t, j) => <li key={j}>{inline(t, `${k}${j}`)}</li>)}</ul>); }
    else if (/^\s*\d+\.\s+/.test(l)) { const it: string[] = []; while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) it.push(lines[i++].replace(/^\s*\d+\.\s+/, "")); out.push(<ol key={k} className="my-2 list-decimal space-y-0.5 pl-6">{it.map((t, j) => <li key={j}>{inline(t, `${k}${j}`)}</li>)}</ol>); }
    else { const p: string[] = []; while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|>|\s*[-*]\s|\s*\d+\.\s)/.test(lines[i])) p.push(lines[i++]); out.push(<p key={k} className="my-2">{inline(p.join("\n"), k)}</p>); }
  }
  return <div className={clsx("break-words text-sm leading-relaxed [&>*:first-child]:mt-0 whitespace-pre-line", className)}>{out}</div>;
}

type Edit = (sel: string) => { text: string; select?: [number, number] };
const TOOLS: { label: string; icon: typeof Bold; edit: Edit; line?: boolean }[] = [
  { label: "Bold", icon: Bold, edit: (s) => ({ text: `**${s || "bold text"}**` }) },
  { label: "Italic", icon: Italic, edit: (s) => ({ text: `*${s || "italic text"}*` }) },
  { label: "Heading", icon: Heading, edit: (s) => ({ text: `## ${s || "Heading"}` }), line: true },
  { label: "Bulleted list", icon: List, edit: (s) => ({ text: (s || "List item").split("\n").map((x) => `- ${x}`).join("\n") }), line: true },
  { label: "Numbered list", icon: ListOrdered, edit: (s) => ({ text: (s || "List item").split("\n").map((x, i) => `${i + 1}. ${x}`).join("\n") }), line: true },
  { label: "Quote", icon: Quote, edit: (s) => ({ text: (s || "Quote").split("\n").map((x) => `> ${x}`).join("\n") }), line: true },
  { label: "Link", icon: LinkIcon, edit: (s) => ({ text: `[${s || "link text"}](https://)` }) },
];

/** Rich text = markdown with a formatting toolbar and a live preview. Stored as plain markdown text. */
export function RichText({ value, onChange, label, rows = 8, maxLength }: { value: string; onChange: (v: string) => void; label: string; rows?: number; maxLength?: number }) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const pending = useRef<[number, number] | null>(null);
  const [preview, setPreview] = useState(false);
  useLayoutEffect(() => { if (pending.current && ta.current) { ta.current.focus(); ta.current.setSelectionRange(...pending.current); pending.current = null; } });
  const apply = (t: (typeof TOOLS)[number]) => {
    const el = ta.current!;
    let a = el.selectionStart, b = el.selectionEnd;
    if (t.line) { a = value.lastIndexOf("\n", a - 1) + 1; const e = value.indexOf("\n", b); b = e < 0 ? value.length : e; }
    const r = t.edit(value.slice(a, b));
    pending.current = [a, a + r.text.length];
    onChange(value.slice(0, a) + r.text + value.slice(b));
  };
  return (
    <div className="rounded-xl border border-border-soft bg-surface-soft focus-within:border-accent focus-within:ring-[3px] focus-within:ring-accent/25">
      <div role="toolbar" aria-label={`${label} formatting`} className="flex flex-wrap items-center gap-0.5 border-b border-border-soft p-1">
        {TOOLS.map((t) => <button type="button" key={t.label} aria-label={t.label} title={t.label} disabled={preview} onClick={() => apply(t)} className="grid size-9 place-items-center rounded-lg text-ink-2 hover:bg-accent-soft hover:text-accent-ink disabled:opacity-40"><t.icon className="size-4" aria-hidden /></button>)}
        <span className="mx-1 h-5 w-px bg-border-soft" />
        {(["Write", "Preview"] as const).map((v) => <button type="button" key={v} aria-pressed={preview === (v === "Preview")} onClick={() => setPreview(v === "Preview")} className={clsx("min-h-9 rounded-lg px-3 text-sm font-medium", preview === (v === "Preview") ? "bg-surface text-accent-ink shadow-card" : "text-ink-2")}>{v}</button>)}
      </div>
      {preview ? <div className="min-h-32 p-3.5">{value.trim() ? <Markdown text={value} /> : <p className="text-sm text-ink-2">Nothing to preview yet.</p>}</div>
        : <textarea ref={ta} aria-label={label} rows={rows} maxLength={maxLength} value={value} onChange={(e) => onChange(e.target.value)} className="block w-full resize-y rounded-b-xl bg-transparent p-3.5 text-base focus:outline-none sm:text-sm" />}
    </div>
  );
}
