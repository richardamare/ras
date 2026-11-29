import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"

/** A stretch between two Prague local times. */
export interface Span {
  readonly start: string
  readonly end: string
}

export const later = (a: string, b: string) => (a > b ? a : b)
export const earlier = (a: string, b: string) => (a < b ? a : b)

/** The minutes the spans take between `from` and `to`, their overlaps counted once. */
export const minutesWithin = (spans: ReadonlyArray<Span>, from: string, to: string) => {
  const clipped = spans
    .map((span) => ({ start: later(span.start, from), end: earlier(span.end, to) }))
    .filter((span) => span.start < span.end)
    .toSorted((a, b) => a.start.localeCompare(b.start))
  let minutes = 0
  let reached = from
  for (const span of clipped) {
    if (span.end <= reached) continue
    minutes += Prague.minutesBetween(later(span.start, reached), span.end)
    reached = span.end
  }
  return minutes
}

/** The days from `first` to `last` as one span. */
export const windowOf = (part: { readonly first: string; readonly last: string }): Span => ({
  start: `${part.first}T00:00`,
  end: `${Prague.addDays(part.last, 1)}T00:00`
})

/** An event takes time the way the Insights count it: timed, kept and shown as busy. */
export const counts = (event: Api.EventEncoded) =>
  !event.allDay && !event.cancelled && event.rsvp !== "declined" && event.showAs !== "free"

/** The time the events took in the window before `now`; a draft's past counts in no total. */
export const takenWithin = (events: ReadonlyArray<Api.EventEncoded>, window: Span, now: string) =>
  minutesWithin(
    events.filter((event) => event.draft === null),
    window.start,
    earlier(window.end, now)
  )

/** The time the events still plan in the window after `now`. */
export const plannedWithin = (events: ReadonlyArray<Span>, window: Span, now: string) =>
  minutesWithin(events, later(window.start, now), window.end)
