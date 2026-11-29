import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"
import * as Work from "@/features/tasks/lib/work"

type Task = Api.TaskSummaryEncoded

export const groupings = ["project", "status", "deadline"] as const

export type Grouping = (typeof groupings)[number]

export const deadlines = ["overdue", "today", "week", "later", "none"] as const

export type Deadline = (typeof deadlines)[number]

/** The project groups' key for the tasks in no project. */
export const noProject = "none"

/** Where a deadline falls from `today`: this week runs to Sunday. */
export const deadlineOf = (deadline: string | null, today: string): Deadline => {
  if (deadline === null) return "none"
  if (deadline < today) return "overdue"
  if (deadline === today) return "today"
  return deadline <= Prague.addDays(today, 6 - Prague.weekday(today)) ? "week" : "later"
}

export interface Group {
  /** A project's id or `none`, a status, or a deadline. */
  readonly key: string
  readonly tasks: ReadonlyArray<Task>
}

/** The tasks in groups, in the order of `projects`, of the statuses or of the deadlines; an empty group is left out. */
export const group = (
  tasks: ReadonlyArray<Task>,
  grouping: Grouping,
  projects: ReadonlyArray<Pick<Api.ProjectEncoded, "id">>,
  today: string
): ReadonlyArray<Group> => {
  const [keys, keyOf]: readonly [ReadonlyArray<string>, (task: Task) => string] =
    grouping === "project"
      ? [[...projects.map((project) => project.id), noProject], (task) => task.project ?? noProject]
      : grouping === "status"
        ? [Work.statuses, (task) => task.status]
        : [deadlines, (task) => deadlineOf(task.deadline, today)]
  const byKey = Map.groupBy(tasks, keyOf)
  return keys.flatMap((key) => {
    const found = byKey.get(key)
    return found === undefined ? [] : [{ key, tasks: found }]
  })
}
