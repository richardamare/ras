import * as Grid from "@/features/calendar/lib/grid"
import * as Period from "@/features/insights/lib/period"
import * as History from "@/features/prototype/lib/history"
import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"

/* PROTOTYPE: what the Insights variants count, over the invented history and the sample week. */

export type Kind = Period.Kind
export const kinds = Period.kinds

export type Source = {
  readonly events: ReadonlyArray<Api.EventEncoded>
  readonly blocks: ReadonlyArray<Api.BlockEncoded>
  readonly tasks: ReadonlyArray<Api.TaskSummaryEncoded>
  readonly projects: ReadonlyArray<Api.ProjectEncoded>
  readonly now: string
  readonly calendars: ReadonlySet<number>
}

export const sourceOf = (
  week: {
    readonly events: ReadonlyArray<Api.EventEncoded>
    readonly blocks: ReadonlyArray<Api.BlockEncoded>
    readonly tasks: ReadonlyArray<Api.TaskSummaryEncoded>
    readonly projects: ReadonlyArray<Api.ProjectEncoded>
    readonly now: string
  },
  calendars: ReadonlySet<number>
): Source => ({
  events: [...History.events, ...week.events],
  blocks: [...History.blocks, ...week.blocks],
  tasks: [...History.tasks, ...week.tasks],
  projects: week.projects,
  now: week.now,
  calendars
})

export const daysOf = (kind: Kind, anchor: string) => {
  const first = Period.first(kind, anchor)
  const last = Prague.addDays(Period.step(kind, first, 1), -1)
  const all: Array<string> = []
  for (let day = first; day <= last; day = Prague.addDays(day, 1)) all.push(day)
  return all
}

export const step = Period.step

/** Taken is the part before now, planned the part after it. */
const split = (start: string, end: string, now: string) => {
  const whole = Math.max(0, Prague.minutesBetween(start, end))
  if (end <= now) return { taken: whole, planned: 0 }
  if (start >= now) return { taken: 0, planned: whole }
  const taken = Prague.minutesBetween(start, now)
  return { taken, planned: whole - taken }
}

const counts = (event: Api.EventEncoded) =>
  !event.allDay && !event.cancelled && event.showAs !== "free" && event.block === null && event.rsvp !== "declined"

export type Entry = {
  readonly kind: "meeting" | "work"
  readonly calendar: number
  readonly title: string
  readonly task: string | null
  readonly day: string
  readonly start: string
  readonly end: string
  readonly taken: number
  readonly planned: number
}

/** Every timed event and work block of the chosen calendars on the given days, each with its taken and planned time. */
export const entries = (source: Source, days: ReadonlyArray<string>): ReadonlyArray<Entry> => {
  const on = new Set(days)
  return [
    ...source.events
      .filter((event) => counts(event) && source.calendars.has(event.calendar) && on.has(event.start.slice(0, 10)))
      .map((event) => ({
        kind: "meeting" as const,
        calendar: event.calendar,
        title: event.title,
        task: null,
        day: event.start.slice(0, 10),
        start: event.start,
        end: event.end,
        ...split(event.start, event.end, source.now)
      })),
    ...source.blocks
      .filter((block) => source.calendars.has(block.calendar) && on.has(block.start.slice(0, 10)))
      .map((block) => {
        const end = Grid.blockEnd(block, source.now)
        return {
          kind: "work" as const,
          calendar: block.calendar,
          title: block.title,
          task: block.task,
          day: block.start.slice(0, 10),
          start: block.start,
          end,
          ...split(block.start, end, source.now)
        }
      })
  ]
}

export const total = (all: ReadonlyArray<Entry>) =>
  all.reduce((sum, one) => ({ taken: sum.taken + one.taken, planned: sum.planned + one.planned }), {
    taken: 0,
    planned: 0
  })

/** A week's days, a month's weeks cut at its edges, or a quarter's months. */
export const parts = (kind: Kind, days: ReadonlyArray<string>) => {
  if (kind === "week") return days.map((day) => ({ label: day, days: [day] }))
  const keyOf = (day: string) => (kind === "month" ? Prague.addDays(day, -Prague.weekday(day)) : day.slice(0, 7))
  const groups = new Map<string, Array<string>>()
  for (const day of days) groups.set(keyOf(day), [...(groups.get(keyOf(day)) ?? []), day])
  return [...groups.values()].map((group) => ({ label: group[0] ?? "", days: group }))
}

export const byCalendar = (all: ReadonlyArray<Entry>, calendars: ReadonlyArray<Api.CalendarEncoded>) =>
  calendars
    .map((calendar) => ({ calendar, ...total(all.filter((one) => one.calendar === calendar.id)) }))
    .filter((one) => one.taken + one.planned > 0)

export const timesheet = (source: Source, all: ReadonlyArray<Entry>) => {
  const work = all.filter((one) => one.kind === "work" && one.taken > 0)
  const projectOf = (task: string | null) =>
    source.projects.find((project) => project.id === source.tasks.find((one) => one.id === task)?.project)
  const names = [...new Set(work.map((one) => projectOf(one.task)?.name ?? "No project"))]
  return names
    .map((name) => {
      const mine = work.filter((one) => (projectOf(one.task)?.name ?? "No project") === name)
      const tasks = [...new Set(mine.map((one) => one.task))].map((task) => ({
        task,
        title: source.tasks.find((one) => one.id === task)?.title ?? "Unknown task",
        minutes: mine.filter((one) => one.task === task).reduce((sum, one) => sum + one.taken, 0)
      }))
      return {
        name,
        minutes: tasks.reduce((sum, task) => sum + task.minutes, 0),
        tasks: tasks.toSorted((a, b) => b.minutes - a.minutes)
      }
    })
    .toSorted((a, b) => b.minutes - a.minutes)
}

export const meetingsByTitle = (all: ReadonlyArray<Entry>) => {
  const meetings = all.filter((one) => one.kind === "meeting" && one.taken > 0)
  return [...new Set(meetings.map((one) => one.title))]
    .map((title) => {
      const same = meetings.filter((one) => one.title === title)
      return {
        title,
        calendar: same[0]?.calendar ?? 0,
        count: same.length,
        minutes: same.reduce((sum, one) => sum + one.taken, 0)
      }
    })
    .toSorted((a, b) => b.minutes - a.minutes)
}

export const looseEnds = (source: Source, today: string) => ({
  unanswered: source.events.filter((event) => event.rsvp === "needsAction" && event.start >= source.now),
  drafts: [
    ...source.events
      .filter((event) => event.draft !== null)
      .map((event) => ({ id: event.id, title: event.title, start: event.start })),
    ...source.blocks
      .filter((block) => block.state === "draft")
      .map((block) => ({ id: block.id, title: block.title, start: block.start }))
  ],
  overdue: source.tasks.filter((task) => task.status !== "done" && task.deadline !== null && task.deadline < today),
  over: source.tasks
    .map((task) => ({
      task,
      spent: source.blocks
        .filter((block) => block.task === task.id && (block.state === "done" || block.state === "running"))
        .reduce((sum, block) => sum + Prague.minutesBetween(block.start, Grid.blockEnd(block, source.now)), 0)
    }))
    .filter(({ task, spent }) => task.estimate !== null && spent > task.estimate)
})

export const hours = (minutes: number) => `${(minutes / 60).toFixed(1).replace(/\.0$/, "")}h`

export type Part = { readonly label: string; readonly days: ReadonlyArray<string> }

/** A day as `Mon 23`, a month's week as `23–29 Nov`, a quarter's month by its name. */
export const partLabel = (kind: Kind, part: Part) => {
  const name = (day: string, options: Intl.DateTimeFormatOptions) => Prague.dayLabel(day, "en-GB", options)
  if (kind === "week") return name(part.label, { weekday: "short", day: "numeric" })
  if (kind === "month" && part.days.length === 1) return name(part.label, { day: "numeric", month: "short" })
  if (kind === "month")
    return `${name(part.days[0] ?? part.label, { day: "numeric" })}–${name(part.days[part.days.length - 1] ?? part.label, { day: "numeric", month: "short" })}`
  return name(part.label, { month: "long" })
}
