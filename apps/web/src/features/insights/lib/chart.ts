import * as Spans from "@/features/insights/lib/spans"
import type * as Api from "@/lib/api/generated/types.gen"

export interface Segment {
  readonly calendar: Api.CalendarEncoded
  readonly state: "taken" | "planned"
  readonly minutes: number
}

export interface Bar {
  readonly first: string
  readonly last: string
  /** From the baseline up: every calendar's taken time, then every calendar's planned time, in the calendars' order. */
  readonly segments: ReadonlyArray<Segment>
  readonly minutes: number
}

/**
 * A bar for each of the period's parts, stacked by calendar. Each calendar counts its own events' time, its overlaps
 * once, as the Insights count each calendar's time.
 */
export const bars = (
  parts: ReadonlyArray<{ readonly first: string; readonly last: string }>,
  calendars: ReadonlyArray<Api.CalendarEncoded>,
  events: ReadonlyArray<Api.EventEncoded>,
  now: string
) => {
  const counted = calendars.map((calendar) => ({
    calendar,
    events: events.filter((event) => event.calendar === calendar.id && Spans.counts(event))
  }))
  return parts.map((part): Bar => {
    const window = Spans.windowOf(part)
    const time = counted.map(({ calendar, events: own }) => ({
      calendar,
      taken: Spans.takenWithin(own, window, now),
      planned: Spans.plannedWithin(own, window, now)
    }))
    const segments = (["taken", "planned"] as const).flatMap((state) =>
      time
        .map((one) => ({ calendar: one.calendar, state, minutes: one[state] }))
        .filter((segment) => segment.minutes > 0)
    )
    return { ...part, segments, minutes: segments.reduce((all, segment) => all + segment.minutes, 0) }
  })
}
