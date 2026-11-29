import * as LucideReact from "lucide-react"

import * as IconButton from "@/components/icon-button"
import * as Button from "@/components/ui/button"
import type * as UseInsightsPeriod from "@/features/prototype/hooks/use-insights-period"
import * as Insights from "@/features/prototype/lib/insights"
import * as Sample from "@/features/prototype/lib/sample"
import * as Week from "@/features/prototype/lib/week"
import * as Utils from "@/lib/utils"

/* PROTOTYPE: the period picker and the calendar chips every Insights variant shares. */

type Props = { readonly period: UseInsightsPeriod.InsightsPeriod }

export const periodLabel = (kind: Insights.Kind, days: ReadonlyArray<string>) => {
  const first = days[0] ?? ""
  const last = days[days.length - 1] ?? ""
  if (kind === "week")
    return `${Week.dayName(first, { day: "numeric", month: "short" })} – ${Week.dayName(last, { day: "numeric", month: "short", year: "numeric" })}`
  if (kind === "month") return Week.dayName(first, { month: "long", year: "numeric" })
  return `Q${Math.floor((Number(first.slice(5, 7)) - 1) / 3) + 1} ${first.slice(0, 4)}`
}

export function PeriodNav({ period, kinds }: Props & { readonly kinds: ReadonlyArray<Insights.Kind> }) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center gap-1">
        <IconButton.IconButton label="Previous" variant="outline" onClick={() => period.step(-1)}>
          <LucideReact.ChevronLeftIcon />
        </IconButton.IconButton>
        <Button.Button variant="outline" disabled={period.holdsToday} onClick={period.today}>
          Today
        </Button.Button>
        <IconButton.IconButton label="Next" variant="outline" onClick={() => period.step(1)}>
          <LucideReact.ChevronRightIcon />
        </IconButton.IconButton>
      </div>
      <span className="min-w-44 text-base font-semibold">{periodLabel(period.kind, period.days)}</span>
      {kinds.length > 1 && (
        <div className="flex rounded-md border p-0.5">
          {kinds.map((one) => (
            <Button.Button
              key={one}
              size="sm"
              variant={one === period.kind ? "secondary" : "ghost"}
              onClick={() => period.setKind(one)}
            >
              <span className="first-letter:uppercase">{one}</span>
            </Button.Button>
          ))}
        </div>
      )}
    </div>
  )
}

export function CalendarChips({ period, className }: Props & { readonly className?: string }) {
  return (
    <div className={Utils.cn("flex flex-wrap items-center gap-1.5", className)}>
      <span className="me-1 text-xs text-muted-foreground">Counting</span>
      {Sample.calendars.map((calendar) => {
        const on = period.chosen.has(calendar.id)
        return (
          <button
            key={calendar.id}
            type="button"
            aria-pressed={on}
            onClick={() => period.toggle(calendar.id)}
            className={Utils.cn(
              "flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium",
              on ? "bg-card" : "border-dashed text-muted-foreground opacity-60"
            )}
          >
            <span
              className={Utils.cn("size-2.5 rounded-sm", !on && "opacity-40")}
              style={{ backgroundColor: calendar.color }}
            />
            {calendar.name}
          </button>
        )
      })}
    </div>
  )
}
