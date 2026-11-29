import * as Grid from "@/features/calendar/lib/grid"
import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"

type Span = readonly [start: string, end: string]

const clipped = ([start, end]: Span, window: { from: string; to: string }): Span | null => {
  const from = start > window.from ? start : window.from
  const to = end < window.to ? end : window.to
  return from < to ? [from, to] : null
}

const minutesOf = (spans: ReadonlyArray<Span>) =>
  spans.reduce((sum, [start, end]) => sum + Prague.minutesBetween(start, end), 0)

/** Overlapping spans merged, so time two meetings share counts once. */
const union = (spans: ReadonlyArray<Span>): ReadonlyArray<Span> =>
  spans
    .toSorted((a, b) => a[0].localeCompare(b[0]))
    .reduce<Array<Span>>((merged, span) => {
      const last = merged.at(-1)
      if (last !== undefined && span[0] <= last[1])
        merged[merged.length - 1] = [last[0], span[1] > last[1] ? span[1] : last[1]]
      else merged.push(span)
      return merged
    }, [])

const takesTime = (event: Api.EventEncoded) =>
  !event.allDay && !event.cancelled && event.showAs !== "free" && event.rsvp !== "declined"

/** The minutes of work blocks and of meetings within `days`; a running block counts up to `now`. */
export const hoursOf = (
  events: ReadonlyArray<Api.EventEncoded>,
  blocks: ReadonlyArray<Api.BlockEncoded>,
  days: ReadonlyArray<string>,
  now: string
) => {
  const window = Grid.windowOf(days)
  const inWindow = (spans: ReadonlyArray<Span>) =>
    spans.flatMap((span) => {
      const inside = clipped(span, window)
      return inside === null ? [] : [inside]
    })
  return {
    work: minutesOf(inWindow(blocks.map((block): Span => [block.start, Grid.blockEnd(block, now)]))),
    meetings: minutesOf(union(inWindow(events.filter(takesTime).map((event): Span => [event.start, event.end]))))
  }
}
