import * as Spans from "@/features/insights/lib/spans"
import type * as Api from "@/lib/api/generated/types.gen"

export type Part = Api.InsightsEncoded["parts"][number]

export interface Cell {
  readonly taken: number
  readonly planned: number
}

/** A row's time in each of the period's parts, and across them. */
export interface Line {
  readonly cells: ReadonlyArray<Cell>
  readonly total: Cell
}

export interface TaskRow extends Line {
  /** The task's title, or `null` for a block the work API no longer knows. */
  readonly task: string | null
}

export interface ProjectRow extends Line {
  readonly project: string | null
  readonly tasks: ReadonlyArray<TaskRow>
}

export interface MeetingRow extends Line {
  readonly title: string
}

export interface Timesheet {
  readonly parts: ReadonlyArray<Part>
  readonly projects: ReadonlyArray<ProjectRow>
  readonly work: Line
  readonly meetings: ReadonlyArray<MeetingRow>
  readonly meetingTotal: Line
  readonly total: Line
}

export interface Source {
  readonly insights: Pick<Api.InsightsEncoded, "parts" | "workBlocks">
  readonly calendars: ReadonlyArray<number>
  /** The events of the period, of every calendar. */
  readonly events: ReadonlyArray<Api.EventEncoded>
  readonly blocks: ReadonlyArray<Api.BlockEncoded>
  readonly tasks: ReadonlyArray<Api.TaskSummaryEncoded>
  readonly projects: ReadonlyArray<Api.ProjectEncoded>
  /** Prague local time, which splits taken time from planned time. */
  readonly now: string
}

const sum = (cells: ReadonlyArray<Cell>): Cell =>
  cells.reduce((all, cell) => ({ taken: all.taken + cell.taken, planned: all.planned + cell.planned }), {
    taken: 0,
    planned: 0
  })

const lineOf = (cells: ReadonlyArray<Cell>): Line => ({ cells, total: sum(cells) })

const added = (lines: ReadonlyArray<Line>, parts: number): Line =>
  lineOf(Array.from({ length: parts }, (_, index) => sum(lines.map((line) => line.cells[index] ?? sum([])))))

const largestFirst = <A extends Line>(lines: ReadonlyArray<A>) =>
  lines.toSorted((a, b) => b.total.taken - a.total.taken || b.total.planned - a.total.planned)

const groupBy = <A>(items: ReadonlyArray<A>, key: (item: A) => string | null) => {
  const groups = new Map<string | null, Array<A>>()
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item])
  return groups
}

/**
 * The period's time against its parts: the work blocks by project and task, then the other events by title. A block's
 * taken time is what the Insights give it, on the day its event starts; the time still planned is what lies after
 * `now`. Only the chosen calendars count.
 */
export const timesheet = (source: Source): Timesheet => {
  const { parts } = source.insights
  const windows = parts.map(Spans.windowOf)
  const chosen = source.events.filter((event) => source.calendars.includes(event.calendar) && Spans.counts(event))
  const blocks = new Map(source.blocks.map((block) => [block.id, block]))
  const tasks = new Map(source.tasks.map((task) => [task.id, task]))
  const projectNames = new Map(source.projects.map((project) => [project.id, project.name]))
  const partOf = (start: string) => windows.findIndex((window) => window.start <= start && start < window.end)

  const blockEvents = new Map(chosen.flatMap((event) => (event.block === null ? [] : [[event.block, event] as const])))
  const taken = source.insights.workBlocks.blocks.flatMap(({ block, minutes }) => {
    const start = blockEvents.get(block)?.start ?? blocks.get(block)?.start
    const part = start === undefined ? -1 : partOf(start)
    return part === -1 ? [] : [{ task: blocks.get(block)?.task ?? null, part, minutes }]
  })
  const planned = [...blockEvents].map(([block, event]) => ({ task: blocks.get(block)?.task ?? null, span: event }))
  const taskIds = new Set([...taken.map((piece) => piece.task), ...planned.map((piece) => piece.task)])

  const taskRows = [...taskIds].map((id) => {
    const task = id === null ? undefined : tasks.get(id)
    const spans = planned.filter((piece) => piece.task === id).map((piece) => piece.span)
    return {
      project: task?.project ?? null,
      row: {
        task: task?.title ?? null,
        ...lineOf(
          windows.map((window, index) => ({
            taken: taken
              .filter((piece) => piece.task === id && piece.part === index)
              .reduce((all, piece) => all + piece.minutes, 0),
            planned: Spans.plannedWithin(spans, window, source.now)
          }))
        )
      }
    }
  })
  const projects = largestFirst(
    [...groupBy(taskRows, (one) => one.project)].map(([project, group]) => {
      const rows = group.map((one) => one.row).filter((row) => row.total.taken + row.total.planned > 0)
      return {
        project: project === null ? null : (projectNames.get(project) ?? null),
        ...added(rows, parts.length),
        tasks: largestFirst(rows)
      }
    })
  ).filter((project) => project.tasks.length > 0)

  const meetings = largestFirst(
    [
      ...groupBy(
        chosen.filter((event) => event.block === null),
        (event) => event.title
      )
    ].map(([title, events]) => ({
      title: title ?? "",
      ...lineOf(
        windows.map((window) => ({
          taken: Spans.takenWithin(events, window, source.now),
          planned: Spans.plannedWithin(events, window, source.now)
        }))
      )
    }))
  ).filter((meeting) => meeting.total.taken + meeting.total.planned > 0)

  const work = added(projects, parts.length)
  const meetingTotal = added(meetings, parts.length)
  return { parts, projects, work, meetings, meetingTotal, total: added([work, meetingTotal], parts.length) }
}

export interface Row {
  readonly key: string
  readonly kind: "project" | "task" | "meetings" | "meeting" | "total"
  /** The project, task or meeting it names; `null` for one with no name and for the group and total rows. */
  readonly name: string | null
  readonly line: Line
}

/** The timesheet's rows top to bottom, as the table shows them and a spreadsheet receives them. */
export const rows = (sheet: Timesheet): ReadonlyArray<Row> => [
  ...sheet.projects.flatMap((project, index): ReadonlyArray<Row> => [
    { key: `p${index}`, kind: "project", name: project.project, line: project },
    ...project.tasks.map((task, at): Row => ({ key: `p${index}t${at}`, kind: "task", name: task.task, line: task }))
  ]),
  ...(sheet.meetings.length === 0
    ? []
    : [
        { key: "m", kind: "meetings", name: null, line: sheet.meetingTotal } satisfies Row,
        ...sheet.meetings.map((meeting, at): Row => ({
          key: `m${at}`,
          kind: "meeting",
          name: meeting.title,
          line: meeting
        }))
      ]),
  { key: "total", kind: "total", name: null, line: sheet.total }
]

/** Tab-separated lines of the time taken, so each value lands in its own cell of a spreadsheet. */
export const tsv = (
  header: ReadonlyArray<string>,
  labelled: ReadonlyArray<{ readonly label: string; readonly line: Line }>,
  show: (minutes: number) => string
) =>
  [
    header,
    ...labelled.map(({ label, line }) => [label, ...line.cells.map((cell) => show(cell.taken)), show(line.total.taken)])
  ]
    .map((cells) => cells.map((cell) => cell.replaceAll(/[\t\n]/g, " ")).join("\t"))
    .join("\n")
