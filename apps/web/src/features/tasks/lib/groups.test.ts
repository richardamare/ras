import * as Vitest from "vitest"

import type * as Api from "@/lib/api/generated/types.gen"
import * as Groups from "@/features/tasks/lib/groups"

// A Wednesday.
const today = "2026-11-18"

const task = (id: string, overrides: Partial<Api.TaskSummaryEncoded> = {}): Api.TaskSummaryEncoded => ({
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
  ...overrides
})

const shape = (groups: ReadonlyArray<Groups.Group>) =>
  groups.map((one) => [one.key, one.tasks.map((each) => each.id)] as const)

Vitest.describe("the Tasks list's groups", () => {
  Vitest.test("follow the projects' order and end with the tasks in no project", () => {
    const tasks = [task("a", { project: "p2" }), task("b"), task("c", { project: "p1" }), task("d", { project: "p2" })]
    Vitest.expect(shape(Groups.group(tasks, "project", [{ id: "p1" }, { id: "p2" }, { id: "p3" }], today))).toEqual([
      ["p1", ["c"]],
      ["p2", ["a", "d"]],
      [Groups.noProject, ["b"]]
    ])
  })

  Vitest.test("follow the statuses' order", () => {
    const tasks = [task("a", { status: "review" }), task("b", { status: "inbox" }), task("c", { status: "review" })]
    Vitest.expect(shape(Groups.group(tasks, "status", [], today))).toEqual([
      ["inbox", ["b"]],
      ["review", ["a", "c"]]
    ])
  })

  Vitest.test("put each deadline before today, on it, this week, later or nowhere", () => {
    const tasks = [
      task("none"),
      task("later", { deadline: "2026-11-23" }),
      task("week", { deadline: "2026-11-22" }),
      task("today", { deadline: today }),
      task("overdue", { deadline: "2026-11-17" })
    ]
    Vitest.expect(shape(Groups.group(tasks, "deadline", [], today))).toEqual([
      ["overdue", ["overdue"]],
      ["today", ["today"]],
      ["week", ["week"]],
      ["later", ["later"]],
      ["none", ["none"]]
    ])
  })
})
