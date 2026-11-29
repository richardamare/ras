import * as ReactI18next from "react-i18next"

import * as Tooltip from "@/components/ui/tooltip"
import * as UseLabels from "@/features/insights/hooks/use-labels"
import * as Chart from "@/features/insights/lib/chart"
import * as Hours from "@/features/insights/lib/hours"
import type * as Period from "@/features/insights/lib/period"
import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"
import * as Utils from "@/lib/utils"

const hatch = (color: string) => `repeating-linear-gradient(135deg, ${color} 0 2px, transparent 2px 5px)`

/** The period's parts as columns stacked by calendar, the time taken solid and the time still planned hatched. */
export function InsightsChart({
  kind,
  calendars,
  bars
}: {
  readonly kind: Period.Kind
  readonly calendars: ReadonlyArray<Api.CalendarEncoded>
  readonly bars: ReadonlyArray<Chart.Bar>
}) {
  const { t } = ReactI18next.useTranslation("Insights")
  const labels = UseLabels.useLabels()
  const most = Math.max(60, ...bars.map((bar) => bar.minutes))
  const today = Prague.today()
  const line = (segment: Chart.Segment) =>
    t(segment.state === "taken" ? "chart.taken" : "chart.planned", {
      calendar: segment.calendar.name,
      time: Hours.clock(segment.minutes)
    })

  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-56 items-end gap-1 border-b">
        {bars.map((bar) => {
          const part = labels.part(kind, bar)
          return (
            <Tooltip.Tooltip key={bar.first}>
              <Tooltip.TooltipTrigger asChild>
                <div
                  tabIndex={0}
                  role="img"
                  aria-label={[part, ...bar.segments.map(line)].join(", ")}
                  className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1 rounded-t-md outline-none hover:bg-accent/40 focus-visible:bg-accent/40"
                >
                  {bar.minutes > 0 && (
                    <span className="text-xs text-muted-foreground tabular-nums">{Hours.clock(bar.minutes)}</span>
                  )}
                  <div
                    className="flex w-6 flex-col-reverse gap-[2px]"
                    style={{ height: `${(bar.minutes / most) * 100}%` }}
                  >
                    {bar.segments.map((segment) => (
                      <span
                        key={`${segment.calendar.id}-${segment.state}`}
                        className="block min-h-[2px] w-full last:rounded-t-[4px]"
                        style={{
                          flexGrow: segment.minutes,
                          ...(segment.state === "taken"
                            ? { backgroundColor: segment.calendar.color }
                            : { background: hatch(segment.calendar.color), opacity: 0.55 })
                        }}
                      />
                    ))}
                  </div>
                </div>
              </Tooltip.TooltipTrigger>
              <Tooltip.TooltipContent side="top" className="flex-col items-start gap-0.5">
                <span className="font-semibold first-letter:uppercase">{part}</span>
                {bar.segments.length === 0 ? (
                  <span>{t("nothing")}</span>
                ) : (
                  bar.segments.map((segment) => (
                    <span key={`${segment.calendar.id}-${segment.state}`} className="tabular-nums">
                      {line(segment)}
                    </span>
                  ))
                )}
              </Tooltip.TooltipContent>
            </Tooltip.Tooltip>
          )
        })}
      </div>
      <div className="flex gap-1">
        {bars.map((bar) => (
          <span
            key={bar.first}
            className={Utils.cn(
              "min-w-0 flex-1 truncate text-center text-xs text-muted-foreground first-letter:uppercase",
              bar.first <= today && today <= bar.last && "font-semibold text-foreground"
            )}
          >
            {labels.part(kind, bar)}
          </span>
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs" aria-label={t("chart.legend")}>
        {calendars.map((calendar) => (
          <li key={calendar.id} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-sm" style={{ backgroundColor: calendar.color }} />
            {calendar.name}
          </li>
        ))}
        <li className="flex items-center gap-1.5 text-muted-foreground">
          <span className="size-2.5 rounded-sm opacity-55" style={{ background: hatch("var(--muted-foreground)") }} />
          {t("chart.stillPlanned")}
        </li>
      </ul>
    </div>
  )
}
