import { useState } from "react";
import { PageHeader } from "../../components/ui";
import { LABEL, entryLabel, parseYmd, useWorkspaceEntries, ymd } from "../calendar/hooks";
import { GuideButton } from "./Guide";
import { EngagementChart, FormatDonut } from "./charts";
import type { PlanItem, Ranges } from "./data";
import { CompetitorLeaderboard, OpportunityList, Panel, PlatformStatCards, RangeTabs, WeekPlan } from "./panels";

/**
 * The week plan is real (content calendar). Competitor research data (engagement, platforms, formats, leaderboard, recommendations, calendar) has no backend
 * endpoints yet. Each card takes `data`/`loading`/`error`; wire the queries in here when they exist. Until then every
 * card renders "Data unavailable".
 */
/** Monday–Sunday of the current week. */
function weekRange(now = new Date()) {
  const mon = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7));
  return [ymd(mon), ymd(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6))] as const;
}

export function Overview() {
  const [range, setRange] = useState<Ranges>("30d");
  const [from, to] = weekRange();
  const week = useWorkspaceEntries(from, to);
  const plan: PlanItem[] | undefined = week.data?.map((i) => ({ id: i.id, day: parseYmd(i.planned_date).toLocaleDateString(undefined, { weekday: "short" }), topic: entryLabel(i), format: LABEL(i.post_type), platform: i.platforms.map(LABEL).join(", "), status: i.status }));
  return (
    <>
      <PageHeader title="Competitor statistics" actions={<div className="flex w-full items-center gap-2 sm:w-auto"><div className="min-w-0 flex-1 sm:flex-none"><RangeTabs value={range} onChange={setRange} /></div><GuideButton /></div>} />
      <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
        <Panel title="Average interactions per post" empty><EngagementChart points={[]} /></Panel>
        <PlatformStatCards />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Panel title="Content formats" empty><FormatDonut formats={[]} /></Panel>
        <CompetitorLeaderboard />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <OpportunityList />
        <WeekPlan data={plan} loading={week.isLoading} error={week.error} />
      </div>
    </>
  );
}
