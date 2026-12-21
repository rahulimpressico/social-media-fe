/** Wall-clock <-> UTC conversion in an IANA timezone, using only Intl. "mo" is 1-12. */
export type Wall = { y: number; mo: number; d: number; h: number; mi: number };
const pad = (n: number) => String(n).padStart(2, "0");

function parts(utcMs: number, tz: string): Wall & { s: number } {
  const p = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(new Date(utcMs));
  const g = (t: string) => Number(p.find((x) => x.type === t)!.value);
  return { y: g("year"), mo: g("month"), d: g("day"), h: g("hour"), mi: g("minute"), s: g("second") };
}

const offsetMs = (utcMs: number, tz: string) => {
  const w = parts(utcMs, tz);
  return Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi, w.s) - Math.floor(utcMs / 1000) * 1000;
};

export function wallToUtc(w: Wall, tz: string): Date {
  const guess = Date.UTC(w.y, w.mo - 1, w.d, w.h, w.mi);
  const t = guess - offsetMs(guess - offsetMs(guess, tz), tz); // second pass settles DST boundaries
  return new Date(t);
}
export const utcToWall = (d: Date, tz: string): Wall => parts(d.getTime(), tz);

// "Day keys" (YYYY-MM-DD) are pure calendar dates, independent of any timezone.
export const dayKey = (w: { y: number; mo: number; d: number }) => `${w.y}-${pad(w.mo)}-${pad(w.d)}`;
export const parseKey = (k: string) => { const [y, mo, d] = k.split("-").map(Number); return { y, mo, d }; };
export const addDays = (k: string, n: number) => { const { y, mo, d } = parseKey(k); const t = new Date(Date.UTC(y, mo - 1, d + n)); return dayKey({ y: t.getUTCFullYear(), mo: t.getUTCMonth() + 1, d: t.getUTCDate() }); };
export const weekdayMon0 = (k: string) => { const { y, mo, d } = parseKey(k); return (new Date(Date.UTC(y, mo - 1, d)).getUTCDay() + 6) % 7; };
export const startOfWeek = (k: string) => addDays(k, -weekdayMon0(k));
export const todayKey = (tz: string) => dayKey(utcToWall(new Date(), tz));
export const monthGrid = (k: string) => { const { y, mo } = parseKey(k); const first = dayKey({ y, mo, d: 1 }); const s = startOfWeek(first); return Array.from({ length: 42 }, (_, i) => addDays(s, i)); };

/** <input type="datetime-local"> value (wall time in tz) <-> Date */
export const toInput = (d: Date, tz: string) => { const w = utcToWall(d, tz); return `${dayKey(w)}T${pad(w.h)}:${pad(w.mi)}`; };
export const fromInput = (v: string, tz: string) => { const [dk, t] = v.split("T"); const [h, mi] = t.split(":").map(Number); return wallToUtc({ ...parseKey(dk), h, mi }, tz); };
export const fmtTime = (d: Date, tz: string) => new Intl.DateTimeFormat(undefined, { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(d);
export const fmtDateTime = (d: Date, tz: string) => new Intl.DateTimeFormat(undefined, { timeZone: tz, dateStyle: "medium", timeStyle: "short" }).format(d);
