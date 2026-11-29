import * as ReactQuery from "@tanstack/react-query"

import type * as UseLabels from "@/features/insights/hooks/use-labels"
import * as TaskTime from "@/features/tasks/lib/time"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import * as Prague from "@/lib/prague"

/** The events of the Insights' period, and the blocks, tasks and projects its work blocks match. */
export const usePeriodWork = (insights: UseLabels.Insights) => {
  const span = { from: `${insights.first}T00:00`, to: `${Prague.addDays(insights.last, 1)}T00:00` }
  const events = ReactQuery.useQuery(Queries.calendarEventsOptions({ query: span }))
  const blocks = ReactQuery.useQuery(Queries.workBlocksOptions({ query: TaskTime.span }))
  const tasks = ReactQuery.useQuery(Queries.workTasksOptions())
  const projects = ReactQuery.useQuery(Queries.workProjectsOptions())
  const error = events.error ?? blocks.error ?? tasks.error ?? projects.error
  const work =
    events.data === undefined || blocks.data === undefined || tasks.data === undefined || projects.data === undefined
      ? undefined
      : { events: events.data, blocks: blocks.data, tasks: tasks.data, projects: projects.data, now: Prague.local() }
  return { work, error }
}
