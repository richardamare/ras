import * as React from "react"

import * as Insights from "@/features/prototype/lib/insights"
import * as Sample from "@/features/prototype/lib/sample"

/** PROTOTYPE: the period an Insights variant shows and the calendars it counts. */
export const useInsightsPeriod = (initial: Insights.Kind) => {
  const today = Sample.now.slice(0, 10)
  const [kind, setKind] = React.useState<Insights.Kind>(initial)
  const [anchor, setAnchor] = React.useState(today)
  const [chosen, setChosen] = React.useState<ReadonlySet<number>>(
    new Set(Sample.calendars.map((calendar) => calendar.id))
  )
  const days = Insights.daysOf(kind, anchor)
  return {
    kind,
    setKind,
    anchor,
    days,
    previousDays: Insights.daysOf(kind, Insights.step(kind, anchor, -1)),
    holdsToday: days.includes(today),
    step: (by: number) => setAnchor(Insights.step(kind, anchor, by)),
    today: () => setAnchor(today),
    chosen,
    toggle: (calendar: number) =>
      setChosen((all) => {
        const next = new Set(all)
        if (next.has(calendar)) next.delete(calendar)
        else next.add(calendar)
        return next
      })
  }
}

export type InsightsPeriod = ReturnType<typeof useInsightsPeriod>
