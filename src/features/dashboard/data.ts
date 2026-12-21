// Shapes the Overview cards render. The research endpoints that produce them do not exist yet,
// so Overview passes nothing and every card shows its "Data unavailable" state. Never mock these.
export type Platform = "instagram" | "facebook" | "linkedin" | "youtube";
export type EngagementPoint = { label: string; value: number };
export type PlatformStat = { platform: Platform; posts: number | null; delta: number | null; series: number[] };
export type FormatShare = { format: string; share: number };
export type LeaderRow = { competitor: string; posts: number | null; share: number | null; change: number | null };
export type Opportunity = { id: string; title: string; summary: string; tags: string[]; sources: number };
export type PlanStatus = "approved" | "in_review" | "in_production" | "draft" | "planned" | "done";
export type PlanItem = { id: string; day: string; topic: string; format: string; platform: string; status: PlanStatus };

export type Ranges = "30d" | "3m" | "6m" | "1y";
export const RANGES: [Ranges, string][] = [["30d", "30 days"], ["3m", "3 months"], ["6m", "6 months"], ["1y", "1 year"]];

/** Props every data card takes. No `data` and not loading means the source is unavailable. */
export type CardData<T> = { data?: T; loading?: boolean; error?: unknown };
