import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"

/** Open tasks whose deadline has passed. */
export const overdue = (tasks: ReadonlyArray<Api.TaskSummaryEncoded>, today: string) =>
  tasks.filter((task) => task.status !== "done" && task.deadline !== null && task.deadline < today)

/** Open tasks whose finished work blocks took longer than their estimate, with the time they took. */
export const overEstimate = (tasks: ReadonlyArray<Api.TaskSummaryEncoded>, blocks: ReadonlyArray<Api.BlockEncoded>) => {
  const spentOn = new Map<string, number>()
  for (const block of blocks)
    if (block.state === "done" && block.end !== null)
      spentOn.set(block.task, (spentOn.get(block.task) ?? 0) + Prague.minutesBetween(block.start, block.end))
  return tasks.flatMap((task) => {
    const spent = spentOn.get(task.id) ?? 0
    return task.status !== "done" && task.estimate !== null && spent > task.estimate ? [{ task, spent }] : []
  })
}
