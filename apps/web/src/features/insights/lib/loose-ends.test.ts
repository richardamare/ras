import * as Vitest from "vitest"

import type * as Api from "@/lib/api/generated/types.gen"
import * as LooseEnds from "@/features/insights/lib/loose-ends"

const task = (id: string, more: Partial<Api.TaskSummaryEncoded>): Api.TaskSummaryEncoded => ({
  id,
  title: id,
  status: "todo",
  assignee: "owner",
  priority: "normal",
  deadline: null,
  estimate: null,
  project: null,
  space: "space",
  created: "2026-11-01T09:00",
  updated: "2026-11-01T09:00",
  closed: null,
  ...more
})

const block = (of: string, start: string, end: string, state: Api.BlockEncoded["state"]): Api.BlockEncoded => ({
  id: `${of}-${start}`,
  task: of,
  title: "",
  calendar: 1,
  start,
  end,
  state
})

Vitest.describe("the loose ends of the insights", () => {
  Vitest.it("finds the open tasks past their deadline", () => {
    const tasks = [
      task("late", { deadline: "2026-11-16" }),
      task("due", { deadline: "2026-11-17" }),
      task("closed", { deadline: "2026-11-01", status: "done" }),
      task("open", {})
    ]
    Vitest.expect(LooseEnds.overdue(tasks, "2026-11-17").map((one) => one.id)).toEqual(["late"])
  })

  Vitest.it("finds the open tasks whose finished blocks took longer than the estimate", () => {
    const tasks = [
      task("over", { estimate: 60 }),
      task("within", { estimate: 120 }),
      task("closed", { estimate: 30, status: "done" })
    ]
    const blocks = [
      block("over", "2026-11-16T09:00", "2026-11-16T10:00", "done"),
      block("over", "2026-11-17T09:00", "2026-11-17T09:30", "done"),
      block("over", "2026-11-18T09:00", "2026-11-18T12:00", "planned"),
      block("within", "2026-11-16T09:00", "2026-11-16T10:00", "done"),
      block("closed", "2026-11-16T09:00", "2026-11-16T10:00", "done")
    ]
    Vitest.expect(LooseEnds.overEstimate(tasks, blocks).map((one) => [one.task.id, one.spent])).toEqual([["over", 90]])
  })
})
