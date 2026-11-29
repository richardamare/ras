import * as Vitest from "vitest"

import * as Plan from "@/features/calendar/lib/plan"
import type * as Api from "@/lib/api/generated/types.gen"

const task = (id: string, fields: Partial<Api.TaskSummaryEncoded> = {}): Api.TaskSummaryEncoded => ({
  id,
  title: id,
  status: "todo",
  assignee: "owner",
  priority: "normal",
  deadline: null,
  estimate: 60,
  project: null,
  space: "space",
  created: "2026-11-01T09:00",
  updated: "2026-11-01T09:00",
  closed: null,
  ...fields
})

const event = (id: string, fields: Partial<Api.EventEncoded> = {}): Api.EventEncoded => ({
  id,
  calendar: 1,
  title: id,
  start: "2026-11-26T10:00",
  end: "2026-11-26T11:00",
  allDay: false,
  kind: "invitation",
  showAs: "tentative",
  rsvp: "needsAction",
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

/** A Wednesday, so its week ends on Sunday 2026-11-29. */
const now = "2026-11-25T10:00"

const ids = (tasks: ReadonlyArray<Api.TaskSummaryEncoded>) => tasks.map((one) => one.id)

Vitest.describe("the Plan tab", () => {
  Vitest.test("splits the tasks by a deadline this week, a later one and none, soonest and most urgent first", () => {
    const tasks = [
      task("undated"),
      task("next-week", { deadline: "2026-12-02" }),
      task("sunday", { deadline: "2026-11-29" }),
      task("overdue", { deadline: "2026-11-20" }),
      task("sunday-urgent", { deadline: "2026-11-29", priority: "urgent" })
    ]
    const plan = Plan.plan(tasks, [], now)
    Vitest.expect(ids(plan.thisWeek)).toEqual(["overdue", "sunday-urgent", "sunday"])
    Vitest.expect(ids(plan.later)).toEqual(["next-week"])
    Vitest.expect(ids(plan.undated)).toEqual(["undated"])
  })

  Vitest.test("lists only the owner's tasks to do, in progress or blocked", () => {
    const tasks = [
      task("todo"),
      task("in-progress", { status: "in_progress" }),
      task("blocked", { status: "blocked" }),
      task("inbox", { status: "inbox" }),
      task("review", { status: "review" }),
      task("done", { status: "done" }),
      task("agent", { assignee: "scout" })
    ]
    Vitest.expect(ids(Plan.plan(tasks, [], now).undated)).toEqual(["todo", "in-progress", "blocked"])
  })

  Vitest.test("leaves out a task whose estimate is covered, and keeps one without an estimate", () => {
    const blocks: ReadonlyArray<Api.BlockEncoded> = [
      {
        id: "b",
        task: "covered",
        title: "covered",
        calendar: 1,
        start: "2026-11-26T09:00",
        end: "2026-11-26T10:00",
        state: "planned"
      }
    ]
    const tasks = [task("covered"), task("unestimated", { estimate: null })]
    Vitest.expect(ids(Plan.plan(tasks, blocks, now).undated)).toEqual(["unestimated"])
  })
})

Vitest.describe("the Inbox and Review tabs", () => {
  Vitest.test("hold the inbox tasks and the tasks in review", () => {
    const tasks = [task("a", { status: "inbox", assignee: "scout" }), task("b", { status: "review" }), task("c")]
    Vitest.expect(ids(Plan.inbox(tasks))).toEqual(["a"])
    Vitest.expect(ids(Plan.inReview(tasks))).toEqual(["b"])
  })

  Vitest.test("hold the invitations still to answer, soonest first", () => {
    const events = [
      event("later", { start: "2026-11-27T10:00", end: "2026-11-27T11:00" }),
      event("sooner"),
      event("accepted", { rsvp: "accepted" }),
      event("cancelled", { cancelled: true }),
      event("plain", { kind: "plain", rsvp: "none" })
    ]
    Vitest.expect(Plan.toAnswer(events).map((one) => one.id)).toEqual(["sooner", "later"])
  })
})

Vitest.describe("the deadlines in the all-day row", () => {
  Vitest.test("are the open tasks due that day", () => {
    const tasks = [
      task("due", { deadline: "2026-11-26" }),
      task("done", { deadline: "2026-11-26", status: "done" }),
      task("other", { deadline: "2026-11-27" })
    ]
    Vitest.expect(ids(Plan.deadlinesOn(tasks, "2026-11-26"))).toEqual(["due"])
  })
})
