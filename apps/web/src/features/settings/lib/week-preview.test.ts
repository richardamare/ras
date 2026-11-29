import * as Vitest from "vitest"

import * as WeekPreview from "@/features/settings/lib/week-preview"
import type * as Api from "@/lib/api/generated/types.gen"

const block = (id: string, task: string, calendar: number): Api.BlockEncoded => ({
  id,
  task,
  title: id,
  calendar,
  start: "2026-11-30T09:00",
  end: "2026-11-30T10:00",
  state: "planned"
})

Vitest.describe("the week beside the settings", () => {
  Vitest.it("draws a space's work blocks in the calendar the space sends them to", () => {
    const drawn = WeekPreview.inSpaceCalendars(
      [block("a", "task-1", 101), block("b", "task-2", 101)],
      [
        { id: "task-1", space: "work" },
        { id: "task-2", space: "home" }
      ],
      [
        { id: "work", calendar: 102 },
        { id: "home", calendar: 101 }
      ]
    )
    Vitest.expect(drawn.map((one) => one.calendar)).toEqual([102, 101])
  })

  Vitest.it("keeps a block in its own calendar while its space has none, or its task is unknown", () => {
    const drawn = WeekPreview.inSpaceCalendars(
      [block("a", "task-1", 101), block("b", "task-9", 103)],
      [{ id: "task-1", space: "work" }],
      [{ id: "work", calendar: null }]
    )
    Vitest.expect(drawn.map((one) => one.calendar)).toEqual([101, 103])
  })

  Vitest.it("puts on the calendar the synced calendars this browser does not hide", () => {
    const shown = WeekPreview.onTheCalendar(
      [
        { id: 101, enabled: true },
        { id: 102, enabled: true },
        { id: 103, enabled: false }
      ],
      new Set([102])
    )
    Vitest.expect([...shown]).toEqual([101])
  })
})
