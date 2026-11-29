import * as React from "react"

import * as Sample from "@/features/prototype/lib/sample"
import * as Week from "@/features/prototype/lib/week"
import * as Prague from "@/lib/prague"

const colors = new Map(Sample.calendars.map((calendar) => [calendar.id, calendar.color]))

const shift = (local: string, minutes: number) =>
  new Date(Date.parse(`${local}:00Z`) + minutes * 60_000).toISOString().slice(0, 16)

/** PROTOTYPE: the sample week and what the variants change in it, held in memory and shared by every variant. */
export const usePrototypeWeek = () => {
  const [tasks, setTasks] = React.useState(Sample.tasks)
  const [blocks, setBlocks] = React.useState(Sample.blocks)
  const [selected, select] = React.useState<Week.Selected>(null)
  const [dragging, setDragging] = React.useState<string | null>(null)
  const [day, setDay] = React.useState(Sample.now.slice(0, 10))

  const taskOf = (id: string) => tasks.find((task) => task.id === id)
  const projectOf = (id: string | null) => Sample.projects.find((project) => project.id === id)
  const calendarOf = (task: string) => Sample.spaces.find((space) => space.id === taskOf(task)?.space)?.calendar ?? 1

  const titleOf = (id: string) => {
    const task = taskOf(id)
    const project = projectOf(task?.project ?? null)
    return project === undefined ? (task?.title ?? id) : `${project.name}: ${task?.title}`
  }

  const stopped = (all: typeof blocks) =>
    all.map((block) => (block.state === "running" ? { ...block, end: Sample.now, state: "done" as const } : block))

  return {
    now: Sample.now,
    today: Sample.now.slice(0, 10),
    days: Sample.days,
    calendars: Sample.calendars,
    spaces: Sample.spaces,
    projects: Sample.projects,
    events: Sample.events,
    tasks,
    blocks,
    selected,
    select,
    dragging,
    setDragging,
    day,
    setDay,
    running: blocks.find((block) => block.state === "running"),
    taskOf,
    projectOf,
    colorOf: (calendar: number) => colors.get(calendar) ?? "var(--primary)",
    spaceColor: (task: string) => colors.get(calendarOf(task)) ?? "var(--primary)",
    plan: (task: string, onDay: string, minute: number, length: number) => {
      const start = `${onDay}T${Week.clock(minute)}`
      setBlocks((all) => [
        ...all,
        {
          id: `planned-${all.length}`,
          task,
          title: titleOf(task),
          calendar: calendarOf(task),
          start,
          end: shift(start, length),
          state: "planned"
        }
      ])
    },
    start: (task: string) =>
      setBlocks((all) => [
        ...stopped(all),
        {
          id: `running-${all.length}`,
          task,
          title: titleOf(task),
          calendar: calendarOf(task),
          start: Sample.now,
          end: null,
          state: "running"
        }
      ]),
    stop: () => setBlocks(stopped),
    setStatus: (id: string, status: (typeof tasks)[number]["status"]) =>
      setTasks((all) =>
        all.map((task) => (task.id === id ? { ...task, status, closed: status === "done" ? Sample.now : null } : task))
      ),
    toggleDone: (id: string) =>
      setTasks((all) =>
        all.map((task) =>
          task.id === id
            ? task.status === "done"
              ? { ...task, status: "todo" as const, closed: null }
              : { ...task, status: "done" as const, closed: Sample.now }
            : task
        )
      ),
    elapsed: (start: string) => Prague.duration(Math.max(0, Prague.minutesBetween(start, Sample.now)))
  }
}

export type PrototypeWeek = ReturnType<typeof usePrototypeWeek>
