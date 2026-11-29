import * as LucideReact from "lucide-react"

import * as InsightsPage from "@/features/prototype/components/insights-page"
import * as SettingsPage from "@/features/prototype/components/settings-page"
import * as TasksList from "@/features/prototype/components/tasks-list"
import * as VariantWorkbench from "@/features/prototype/components/variant-workbench"
import * as UsePrototypeWeek from "@/features/prototype/hooks/use-prototype-week"
import * as UseVariant from "@/features/prototype/hooks/use-variant"
import * as Week from "@/features/prototype/lib/week"

/*
 * PROTOTYPE, throwaway: the calendar-centric console on `/prototype`. `?page=` picks the page, `?variant=` its
 * variant, and the bar at the bottom cycles them. Sample data, held in memory; nothing reaches the API.
 */
export function PrototypePage() {
  const week = UsePrototypeWeek.usePrototypeWeek()
  const { page, variant, keys, name, cycle, go } = UseVariant.useVariant()
  const nav = { page, go }
  const plannedHere = week.blocks.filter((block) => block.id.startsWith("planned-")).length

  return (
    <div className="flex h-svh flex-col">
      <div className="min-h-0 flex-1">
        {page === "calendar" && <VariantWorkbench.VariantWorkbench week={week} nav={nav} />}
        {page === "tasks" && <TasksList.TasksList week={week} nav={nav} />}
        {page === "insights" && <InsightsPage.InsightsPage week={week} nav={nav} />}
        {page === "settings" && <SettingsPage.SettingsPage week={week} nav={nav} />}
      </div>
      <div className="flex h-11 shrink-0 items-center justify-center gap-4 bg-neutral-950 px-4 text-sm text-neutral-100">
        <span className="rounded bg-amber-400 px-1.5 text-xs font-bold text-neutral-950">PROTOTYPE</span>
        <span className="text-xs text-neutral-400 uppercase">{page}</span>
        <span className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Previous variant"
            disabled={keys.length < 2}
            className="rounded p-1 hover:bg-neutral-800 disabled:opacity-30"
            onClick={() => cycle(-1)}
          >
            <LucideReact.ChevronLeftIcon className="size-4" />
          </button>
          <span className="w-[30rem] truncate text-center">
            <span className="font-bold">{variant}</span> · {name}
          </span>
          <button
            type="button"
            aria-label="Next variant"
            disabled={keys.length < 2}
            className="rounded p-1 hover:bg-neutral-800 disabled:opacity-30"
            onClick={() => cycle(1)}
          >
            <LucideReact.ChevronRightIcon className="size-4" />
          </button>
        </span>
        <span className="text-xs text-neutral-400 tabular-nums">
          clock pinned to {Week.dayName(week.today, { weekday: "short" })} {week.now.slice(11)} · {plannedHere} planned
          here · ← → switch
        </span>
      </div>
    </div>
  )
}
