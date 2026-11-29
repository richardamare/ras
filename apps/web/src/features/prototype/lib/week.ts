import * as Grid from "@/features/calendar/lib/grid"
import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"

/* PROTOTYPE: what the variants derive from the sample week. */

export const taskDragType = "application/x-ras-prototype-task"

export type Selected =
  | { readonly kind: "task"; readonly id: string }
  | { readonly kind: "event"; readonly id: string }
  | null

type Task = Api.TaskSummaryEncoded
type Block = Api.BlockEncoded

export const workDay = { from: 8 * 60, to: 18 * 60, capacity: 8 * 60 }

const minutes = (block: Block, now: string) =>
  Math.max(0, Prague.minutesBetween(block.start, Grid.blockEnd(block, now)))

/** A finished or planned block's length. */
export const minutesOf = (block: Block) =>
  block.end === null ? 0 : Math.max(0, Prague.minutesBetween(block.start, block.end))

export const spent = (blocks: ReadonlyArray<Block>, task: string, now: string) =>
  blocks
    .filter((block) => block.task === task && (block.state === "done" || block.state === "running"))
    .reduce((sum, block) => sum + minutes(block, now), 0)

export const planned = (blocks: ReadonlyArray<Block>, task: string, now: string) =>
  blocks
    .filter((block) => block.task === task && (block.state === "planned" || block.state === "draft"))
    .reduce((sum, block) => sum + minutes(block, now), 0)

/** The estimate not yet covered by time spent or planned; a task without an estimate still wants an hour. */
export const unplanned = (task: Task, blocks: ReadonlyArray<Block>, now: string) =>
  Math.max(0, (task.estimate ?? 60) - spent(blocks, task.id, now) - planned(blocks, task.id, now))

const urgency = (task: Task) => ["urgent", "high", "normal", "low"].indexOf(task.priority)

const byUrgency = (a: Task, b: Task) =>
  (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999") || urgency(a) - urgency(b)

/** The owner's open tasks with time still to find in the calendar, soonest deadline first. */
export const toPlan = (tasks: ReadonlyArray<Task>, blocks: ReadonlyArray<Block>, now: string) =>
  tasks
    .filter(
      (task) =>
        task.assignee === "owner" &&
        ["todo", "in_progress", "blocked"].includes(task.status) &&
        unplanned(task, blocks, now) > 0
    )
    .toSorted(byUrgency)

export const inbox = (tasks: ReadonlyArray<Task>) => tasks.filter((task) => task.status === "inbox")

export const inReview = (tasks: ReadonlyArray<Task>) => tasks.filter((task) => task.status === "review")

export const deadlinesOn = (tasks: ReadonlyArray<Task>, day: string) =>
  tasks.filter((task) => task.status !== "done" && task.deadline === day)

export const toAnswer = (events: ReadonlyArray<Api.EventEncoded>) =>
  events.filter((event) => event.rsvp === "needsAction")

const timedOn = (events: ReadonlyArray<Api.EventEncoded>, day: string) =>
  events.filter(
    (event) => !event.allDay && !event.cancelled && event.showAs !== "free" && event.start.slice(0, 10) === day
  )

const blocksOn = (blocks: ReadonlyArray<Block>, day: string) =>
  blocks.filter((block) => block.start.slice(0, 10) === day)

/** A day's minutes in meetings and in work blocks, and what an eight-hour day has left. */
export const load = (
  events: ReadonlyArray<Api.EventEncoded>,
  blocks: ReadonlyArray<Block>,
  day: string,
  now: string
) => {
  const meetings = timedOn(events, day).reduce((sum, event) => sum + Prague.minutesBetween(event.start, event.end), 0)
  const work = blocksOn(blocks, day).reduce((sum, block) => sum + minutes(block, now), 0)
  return { meetings, work, free: Math.max(0, workDay.capacity - meetings - work) }
}

/** The first gap of `length` minutes in the day's working hours, not before `earliest`. */
export const firstFree = (
  events: ReadonlyArray<Api.EventEncoded>,
  blocks: ReadonlyArray<Block>,
  day: string,
  length: number,
  earliest: number,
  now: string
) => {
  const busy = [
    ...timedOn(events, day).map((event) => [Grid.minuteOf(event.start), Grid.minuteOf(event.end)] as const),
    ...blocksOn(blocks, day).map(
      (block) => [Grid.minuteOf(block.start), Grid.minuteOf(Grid.blockEnd(block, now))] as const
    )
  ].toSorted((a, b) => a[0] - b[0])
  let start = Math.max(workDay.from, Math.ceil(earliest / 15) * 15)
  for (const [from, to] of busy) {
    if (from - start >= length) break
    start = Math.max(start, to)
  }
  return start
}

export const clock = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`

/** `1:30` as `1h 30m`, and a whole hour as `2h`. */
export const span = (total: number) => {
  const hours = Math.floor(total / 60)
  const rest = total % 60
  if (hours === 0) return `${rest}m`
  return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`
}

export const dayName = (day: string, options: Intl.DateTimeFormatOptions) => Prague.dayLabel(day, "en-GB", options)

/** The block a task is in now, or the next one planned for it. */
export const nextBlock = (blocks: ReadonlyArray<Block>, task: string, now: string) =>
  blocks
    .filter(
      (block) =>
        block.task === task &&
        (block.state === "running" || ((block.state === "planned" || block.state === "draft") && block.start >= now))
    )
    .toSorted((a, b) => a.start.localeCompare(b.start))[0]

export const isOpen = (task: Task) => task.status !== "done"
