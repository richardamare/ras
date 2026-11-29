import * as Vitest from "vitest"

import type * as Api from "@/lib/api/generated/types.gen"
import * as Time from "@/features/tasks/lib/time"

const now = "2026-11-17T12:00"

const block = (overrides: Partial<Api.BlockEncoded>): Api.BlockEncoded => ({
  id: "block",
  task: "task",
  title: "ras: task",
  calendar: 1,
  start: "2026-11-17T09:00",
  end: "2026-11-17T10:00",
  state: "done",
  ...overrides
})

const blocks = [
  block({ start: "2026-11-16T09:00", end: "2026-11-16T10:30" }),
  block({ start: "2026-11-17T11:30", end: null, state: "running" }),
  block({ start: "2026-11-20T09:00", end: "2026-11-20T10:00", state: "planned" }),
  block({ start: "2026-11-19T13:00", end: "2026-11-19T13:45", state: "draft" })
]

Vitest.describe("a task's time in the calendar", () => {
  Vitest.test("counts the done blocks and the running one up to now as spent", () => {
    Vitest.expect(Time.spent(blocks, now)).toBe(120)
  })

  Vitest.test("counts the planned and draft blocks as planned", () => {
    Vitest.expect(Time.planned(blocks, now)).toBe(105)
  })

  Vitest.test("leaves as remaining the estimate minus the time spent and planned", () => {
    Vitest.expect(Time.remaining(300, blocks, now)).toBe(75)
  })

  Vitest.test("never leaves less than nothing remaining", () => {
    Vitest.expect(Time.remaining(60, blocks, now)).toBe(0)
  })

  Vitest.test("has no remaining time without an estimate", () => {
    Vitest.expect(Time.remaining(null, blocks, now)).toBeUndefined()
  })

  Vitest.test("names the running block as the next one", () => {
    Vitest.expect(Time.nextBlock(blocks)?.state).toBe("running")
  })

  Vitest.test("names the earliest planned or draft block as the next one when none runs", () => {
    Vitest.expect(Time.nextBlock(blocks.filter((one) => one.state !== "running"))?.start).toBe("2026-11-19T13:00")
  })

  Vitest.test("names no next block for a task with only done blocks", () => {
    Vitest.expect(Time.nextBlock([block({})])).toBeUndefined()
  })
})
