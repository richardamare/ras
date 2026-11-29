import * as Vitest from "vitest"

import type * as Api from "@/lib/api/generated/types.gen"
import * as Chart from "@/features/insights/lib/chart"

const calendar = (id: number, name: string): Api.CalendarEncoded => ({
  id,
  name,
  color: "#336699",
  writable: true,
  enabled: true
})

const event = (
  calendarId: number,
  start: string,
  end: string,
  more: Partial<Api.EventEncoded> = {}
): Api.EventEncoded => ({
  id: `${calendarId}-${start}`,
  calendar: calendarId,
  title: "Call",
  start,
  end,
  allDay: false,
  kind: "plain",
  showAs: "busy",
  rsvp: "none",
  cancelled: false,
  recurring: false,
  location: null,
  category: null,
  notes: null,
  attendees: [],
  copyOf: null,
  block: null,
  draft: null,
  ...more
})

const work = calendar(1, "Consulting")
const home = calendar(2, "Personal")
const days = [
  { first: "2026-11-16", last: "2026-11-16" },
  { first: "2026-11-17", last: "2026-11-17" }
]

Vitest.describe("the insights chart", () => {
  Vitest.it("stacks each part's taken time by calendar, then the time still planned, and skips what is empty", () => {
    const bars = Chart.bars(
      days,
      [work, home],
      [
        event(1, "2026-11-16T09:00", "2026-11-16T11:00"),
        event(1, "2026-11-17T11:30", "2026-11-17T13:00"),
        event(2, "2026-11-17T11:45", "2026-11-17T12:45")
      ],
      "2026-11-17T12:00"
    )
    Vitest.expect(bars.map((bar) => bar.minutes)).toEqual([120, 150])
    Vitest.expect(bars[1]!.segments.map((one) => [one.calendar.name, one.state, one.minutes])).toEqual([
      ["Consulting", "taken", 30],
      ["Personal", "taken", 15],
      ["Consulting", "planned", 60],
      ["Personal", "planned", 45]
    ])
  })

  Vitest.it("counts only the given calendars and the events that take time, a calendar's overlaps once", () => {
    const bars = Chart.bars(
      days.slice(0, 1),
      [work],
      [
        event(1, "2026-11-16T09:00", "2026-11-16T10:00"),
        event(1, "2026-11-16T09:30", "2026-11-16T10:30"),
        event(1, "2026-11-16T13:00", "2026-11-16T14:00", { showAs: "free" }),
        event(2, "2026-11-16T15:00", "2026-11-16T16:00")
      ],
      "2026-11-17T12:00"
    )
    Vitest.expect(bars[0]!.minutes).toBe(90)
  })
})
