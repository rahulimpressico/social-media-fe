import clsx from "clsx";
import { Check, ExternalLink } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { blank, isUrl, parseInput, toText, type Col, type Row, type Val } from "./data";

const hue = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7);
export const chipStyle = (s: string) => ({ background: `hsl(${hue(s.toLowerCase())} 70% 92%)`, color: `hsl(${hue(s.toLowerCase())} 55% 26%)` });
export const Chip = ({ text }: { text: string }) => <span style={chipStyle(text)} className="inline-block max-w-full truncate rounded-full px-2 py-0.5 text-xs font-medium">{text}</span>;

/** Read-only rendering of a cell: chips for choices, clickable links, check marks. */
export function CellView({ col, row, onToggle }: { col: Col; row: Row; onToggle?: (v: boolean) => void }) {
  const v = row.cells[col.key];
  const link = row.links[col.key];
  if (col.type === "checkbox") return <button type="button" tabIndex={-1} aria-label={`${col.name}: ${v ? "checked" : "unchecked"}`} onClick={(e) => { e.stopPropagation(); onToggle?.(!v); }} className={clsx("grid size-5 place-items-center rounded border", v ? "border-accent bg-accent text-white" : "border-border-soft bg-surface")}>{v ? <Check className="size-3.5" aria-hidden /> : null}</button>;
  if (blank(v) && !link) return null;
  if (col.type === "dropdown" || col.type === "status") return <Chip text={toText(v)} />;
  if (col.type === "multi_select" && Array.isArray(v)) return <span className="flex gap-1 overflow-hidden">{v.map((x) => <Chip key={x} text={x} />)}</span>;
  const text = toText(v);
  const href = link ?? ((col.type === "url" || col.type === "reference") && isUrl(text) ? (/^www\./i.test(text) ? `https://${text}` : text) : null);
  if (href) return <a href={href} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="inline-flex max-w-full items-center gap-1 text-accent-ink underline"><span className="truncate">{text || href}</span><ExternalLink className="size-3 shrink-0" aria-hidden /></a>;
  return <span className="truncate">{text.replace(/\s*\n\s*/g, " ⏎ ")}</span>;
}

const base = "w-full rounded-md border border-accent bg-surface px-2 text-sm outline-none ring-2 ring-accent/25";

/** Editor for one value; used inside grid cells (variant "cell": commits on Enter/blur) and in the row side panel (variant "form": commits on every change). */
export function FieldInput({ col, value, members, variant = "cell", initial, onCommit, onCancel, label }: {
  col: Col; value: Val; members?: string[]; variant?: "cell" | "form"; initial?: string; onCommit: (v: Val) => void; onCancel?: () => void; label?: string;
}) {
  const [t, setT] = useState(initial ?? toText(value));
  const ref = useRef<HTMLInputElement & HTMLTextAreaElement & HTMLSelectElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (variant !== "cell" || !el) return;
    el.focus();
    if (initial === undefined) el.select?.(); else el.setSelectionRange?.(el.value.length, el.value.length); // typing started the edit: caret goes after the first character
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const aria = label ?? col.name;
  const cell = variant === "cell";
  const fired = useRef(false); // an edit commits once: Enter then the blur that follows must not save twice, and Escape must not save at all
  const done = (x: string) => { if (cell) { if (fired.current) return; fired.current = true; } onCommit(parseInput(col, x)); };
  const keys = (e: React.KeyboardEvent, multiline = false) => {
    if (!cell) return;
    if (e.key === "Escape") { e.preventDefault(); fired.current = true; onCancel?.(); }
    else if (e.key === "Enter" && !(multiline && e.shiftKey)) { e.preventDefault(); done(t); }
    else if (e.key === "Tab") { done(t); } // the grid moves right after the commit
  };
  const cls = cell ? base + " h-8" : "h-10 w-full rounded-xl border border-border-soft bg-surface-soft px-3 text-sm focus:border-accent focus:bg-surface focus:outline-none focus:ring-[3px] focus:ring-accent/25";
  if (col.type === "checkbox") return <input ref={ref} type="checkbox" aria-label={aria} checked={!!value} onChange={(e) => onCommit(e.target.checked)} className="size-5 accent-[var(--color-accent)]" />;
  if (col.type === "dropdown" || col.type === "status") {
    const opts = Array.from(new Set([...col.options, ...(blank(value) ? [] : [toText(value)])]));
    return <select ref={ref} aria-label={aria} value={toText(value)} onChange={(e) => onCommit(e.target.value || null)} onBlur={() => cell && onCancel?.()} onKeyDown={(e) => { if (cell && e.key === "Escape") onCancel?.(); }} className={cls}><option value="" /> {opts.map((o) => <option key={o} value={o}>{o}</option>)}</select>;
  }
  if (col.type === "multi_select") {
    const cur = Array.isArray(value) ? value : [];
    const all = Array.from(new Set([...col.options, ...cur]));
    return (
      <div role="group" aria-label={aria} tabIndex={0} onKeyDown={(e) => { if (cell && (e.key === "Escape" || e.key === "Enter")) { e.preventDefault(); onCancel?.(); } }} className={clsx("flex flex-wrap gap-1 rounded-md border border-accent bg-surface p-1.5", cell && "absolute left-0 top-0 z-30 min-w-48 shadow-card")} autoFocus={cell}>
        {all.map((o) => <label key={o} className="flex items-center gap-1 rounded-md bg-surface-soft px-2 py-1 text-xs"><input type="checkbox" checked={cur.includes(o)} onChange={(e) => onCommit(e.target.checked ? [...cur, o] : cur.filter((x) => x !== o))} />{o}</label>)}
        {!all.length && <span className="px-1 text-xs text-ink-2">Add options in column settings</span>}
      </div>
    );
  }
  if (col.type === "long_text") return <textarea ref={ref} aria-label={aria} rows={cell ? 4 : 3} value={t} onChange={(e) => setT(e.target.value)} onBlur={() => (cell ? done(t) : onCommit(parseInput(col, t)))} onKeyDown={(e) => keys(e, true)} className={clsx(cell ? base + " absolute left-0 top-0 z-30 min-h-24 w-72 py-1.5 shadow-card" : cls + " h-auto py-2")} />;
  const type = col.type === "date" ? "date" : col.type === "time" ? "time" : col.type === "number" ? "number" : "text";
  const list = col.type === "person" && members?.length ? `members-${col.key}` : undefined;
  return (
    <>
      <input ref={ref} aria-label={aria} type={type} list={list} step={col.type === "number" ? "any" : undefined} value={t} onChange={(e) => setT(e.target.value)} onBlur={() => (cell ? done(t) : parseInput(col, t) !== (value ?? null) && onCommit(parseInput(col, t)))} onKeyDown={keys} className={cls} />
      {list && <datalist id={list}>{members!.map((m) => <option key={m} value={m} />)}</datalist>}
    </>
  );
}
