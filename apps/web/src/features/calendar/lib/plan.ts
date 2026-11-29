import * as TaskTime from "@/features/tasks/lib/time"
import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"

type Task = Api.TaskSummaryEncoded

export const tabs = ["plan", "inbox", "review"] as const
export type Tab = (typeof tabs)[number]

const plannable: ReadonlyArray<Task["status"]> = ["todo", "in_progress", "blocked"]
const urgency: ReadonlyArray<Task["priority"]> = ["urgent", "high", "normal", "low"]

const byDeadline = (a: Task, b: Task) =>
  (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999") ||
  urgency.indexOf(a.priority) - urgency.indexOf(b.priority)

/** The Sunday that ends `today`'s week. */
export const weekEnd = (today: string) => Prague.addDays(today, 6 - Prague.weekday(today))

/**
 * The owner's open tasks that still need time, soonest deadline first, split by when they are due: by the end of
 * this week (overdue ones too), later, or never. A task without an estimate counts as still needing time.
 */
export const plan = (tasks: ReadonlyArray<Task>, blocks: ReadonlyArray<Api.BlockEncoded>, now: string) => {
  const end = weekEnd(now.slice(0, 10))
  const open = tasks
    .filter(
      (task) =>
        task.assignee === "owner" &&
        plannable.includes(task.status) &&
        TaskTime.remaining(
          task.estimate,
          blocks.filter((block) => block.task === task.id),
          now
        ) !== 0
    )
    .toSorted(byDeadline)
  return {
    thisWeek: open.filter((task) => task.deadline !== null && task.deadline <= end),
    later: open.filter((task) => task.deadline !== null && task.deadline > end),
    undated: open.filter((task) => task.deadline === null)
  }
}

export const inbox = (tasks: ReadonlyArray<Task>) => tasks.filter((task) => task.status === "inbox")

export const inReview = (tasks: ReadonlyArray<Task>) => tasks.filter((task) => task.status === "review")

/** The invitations the owner has not answered, soonest first. */
export const toAnswer = (events: ReadonlyArray<Api.EventEncoded>) =>
  events
    .filter((event) => event.kind === "invitation" && event.rsvp === "needsAction" && !event.cancelled)
    .toSorted((a, b) => a.start.localeCompare(b.start))

/** The open tasks due on `day`, as its all-day row shows them. */
export const deadlinesOn = (tasks: ReadonlyArray<Task>, day: string) =>
  tasks.filter((task) => task.status !== "done" && task.deadline === day)
