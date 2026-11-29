import * as Vitest from "vitest"

import * as Load from "@/features/calendar/lib/load"
import type * as Api from "@/lib/api/generated/types.gen"

const event = (start: string, end: string, fields: Partial<Api.EventEncoded> = {}): Api.EventEncoded => ({
  id: start,
  calendar: 1,
  title: "Meeting",
  start,
  end,
  allDay: false,
  kind: "plain",
  showAs: "busy",
  rsvp: "accepted",
  cancelled: false,
  recurring: false,
  location: null,
  category: null,
  notes: null,
  attendees: [],
  copyOf: null,
  block: null,
  draft: null,
  ...fields
})

const block = (start: string, end: string | null, state: Api.BlockEncoded["state"]): Api.BlockEncoded => ({
  id: start,
  task: "task",
  title: "Task",
  calendar: 1,
  start,
  end,
  state
})

const days = ["2026-11-23", "2026-11-24"]

Vitest.describe("the hours of work and meetings in view", () => {
  Vitest.test("sum every block, a running one up to now", () => {
    const blocks = [
      block("2026-11-23T09:00", "2026-11-23T10:00", "done"),
      block("2026-11-24T09:00", "2026-11-24T09:30", "draft"),
      block("2026-11-24T13:00", null, "running")
    ]
    Vitest.expect(Load.hoursOf([], blocks, days, "2026-11-24T13:45").work).toBe(135)
  })

  Vitest.test("count time two meetings share once", () => {
    const events = [
      event("2026-11-23T09:00", "2026-11-23T10:00"),
      event("2026-11-23T09:30", "2026-11-23T11:00"),
      event("2026-11-24T14:00", "2026-11-24T14:15")
    ]
    Vitest.expect(Load.hoursOf(events, [], days, "2026-11-23T08:00").meetings).toBe(135)
  })

  Vitest.test("leave out all-day, free, cancelled and declined events", () => {
    const events = [
      event("2026-11-23T00:00", "2026-11-24T00:00", { allDay: true }),
      event("2026-11-23T09:00", "2026-11-23T10:00", { showAs: "free" }),
      event("2026-11-23T11:00", "2026-11-23T12:00", { cancelled: true }),
      event("2026-11-23T13:00", "2026-11-23T14:00", { kind: "invitation", rsvp: "declined" })
    ]
    Vitest.expect(Load.hoursOf(events, [], days, "2026-11-23T08:00").meetings).toBe(0)
  })

  Vitest.test("count only the part inside the days in view", () => {
    const events = [event("2026-11-24T23:00", "2026-11-25T01:00")]
    Vitest.expect(Load.hoursOf(events, [], days, "2026-11-23T08:00").meetings).toBe(60)
  })
})
