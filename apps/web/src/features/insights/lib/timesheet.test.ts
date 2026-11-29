import * as Vitest from "vitest"

import type * as Api from "@/lib/api/generated/types.gen"
import * as Timesheet from "@/features/insights/lib/timesheet"

const consulting = 1
const personal = 2

const parts: Array<Timesheet.Part> = [
  { first: "2026-11-16", last: "2026-11-16", taken: 0, planned: 0 },
  { first: "2026-11-17", last: "2026-11-17", taken: 0, planned: 0 }
]

const block = (id: string, task: string, start: string): Api.BlockEncoded => ({
  id,
  task,
  title: "",
  calendar: consulting,
  start,
  end: null,
  state: "done"
})

const event = (id: string, start: string, end: string, more: Partial<Api.EventEncoded> = {}): Api.EventEncoded => ({
  id,
  calendar: consulting,
  title: "Standup",
  start,
  end,
  allDay: false,
  kind: "plain",
  showAs: "busy",
  rsvp: "none",
  cancelled: false,
  recurring: false,
  location: null,
  category: null,
  notes: null,
  attendees: [],
  copyOf: null,
  block: null,
  draft: null,
  ...more
})

const task = (id: string, title: string, project: string | null): Api.TaskSummaryEncoded => ({
  id,
  title,
  status: "in_progress",
  assignee: "owner",
  priority: "normal",
  deadline: null,
  estimate: null,
  project,
  space: "space",
  created: "2026-11-01T09:00",
  updated: "2026-11-01T09:00",
  closed: null
})

const project = (id: string, name: string): Api.ProjectEncoded => ({
  id,
  space: "space",
  name,
  status: "active",
  deadline: null,
  description: null
})

const source = (more: Partial<Timesheet.Source>): Timesheet.Source => ({
  insights: { parts, workBlocks: { minutes: 0, blocks: [] } },
  calendars: [consulting, personal],
  events: [],
  blocks: [],
  tasks: [task("t1", "Design", "p1"), task("t2", "Review", "p1"), task("t3", "Errands", null)],
  projects: [project("p1", "Website")],
  now: "2026-11-17T12:00",
  ...more
})

const cells = (line: Timesheet.Line) => line.cells.map((cell) => [cell.taken, cell.planned])

Vitest.describe("the timesheet", () => {
  Vitest.it("puts each block's taken time under its project and task, on the day its event starts", () => {
    const sheet = Timesheet.timesheet(
      source({
        insights: {
          parts,
          workBlocks: {
            minutes: 225,
            blocks: [
              { block: "b1", minutes: 60 },
              { block: "b2", minutes: 30 },
              { block: "b3", minutes: 45 },
              { block: "b4", minutes: 90 }
            ]
          }
        },
        blocks: [
          block("b1", "t1", "2026-11-16T09:00"),
          block("b2", "t1", "2026-11-17T09:00"),
          block("b3", "t2", "2026-11-16T13:00"),
          block("b4", "t3", "2026-11-16T15:00")
        ]
      })
    )
    Vitest.expect(sheet.projects.map((one) => one.project)).toEqual(["Website", null])
    const [website, none] = sheet.projects
    Vitest.expect(cells(website!)).toEqual([
      [105, 0],
      [30, 0]
    ])
    Vitest.expect(website!.tasks.map((one) => [one.task, one.total.taken])).toEqual([
      ["Design", 90],
      ["Review", 45]
    ])
    Vitest.expect(none!.tasks.map((one) => [one.task, one.total.taken])).toEqual([["Errands", 90]])
    Vitest.expect(sheet.total.total).toEqual({ taken: 225, planned: 0 })
  })

  Vitest.it("keeps the time of a block the work API no longer knows, under no project and no task", () => {
    const sheet = Timesheet.timesheet(
      source({
        insights: { parts, workBlocks: { minutes: 15, blocks: [{ block: "gone", minutes: 15 }] } },
        events: [event("e1", "2026-11-16T10:00", "2026-11-16T10:15", { block: "gone" })]
      })
    )
    Vitest.expect(sheet.projects).toEqual([
      Vitest.expect.objectContaining({ project: null, tasks: [Vitest.expect.objectContaining({ task: null })] })
    ])
    Vitest.expect(cells(sheet.work)).toEqual([
      [15, 0],
      [0, 0]
    ])
  })

  Vitest.it("counts the part of a block after now as still planned", () => {
    const sheet = Timesheet.timesheet(
      source({
        blocks: [block("b1", "t1", "2026-11-17T11:00")],
        events: [event("e1", "2026-11-17T11:00", "2026-11-17T13:30", { block: "b1" })]
      })
    )
    Vitest.expect(cells(sheet.projects[0]!.tasks[0]!)).toEqual([
      [0, 0],
      [0, 90]
    ])
  })

  Vitest.it("adds up the meetings by title, the time before now taken and after it planned", () => {
    const sheet = Timesheet.timesheet(
      source({
        events: [
          event("e1", "2026-11-16T09:00", "2026-11-16T09:30"),
          event("e2", "2026-11-17T11:30", "2026-11-17T12:30"),
          event("e3", "2026-11-16T14:00", "2026-11-16T16:00", { title: "Workshop" })
        ]
      })
    )
    Vitest.expect(sheet.meetings.map((one) => [one.title, cells(one)])).toEqual([
      [
        "Workshop",
        [
          [120, 0],
          [0, 0]
        ]
      ],
      [
        "Standup",
        [
          [30, 0],
          [30, 30]
        ]
      ]
    ])
    Vitest.expect(sheet.meetingTotal.total).toEqual({ taken: 180, planned: 30 })
  })

  Vitest.it("counts a meeting's copy in a second calendar once", () => {
    const sheet = Timesheet.timesheet(
      source({
        events: [
          event("e1", "2026-11-16T09:00", "2026-11-16T10:00"),
          event("e2", "2026-11-16T09:00", "2026-11-16T10:00", { calendar: personal, kind: "copy" })
        ]
      })
    )
    Vitest.expect(sheet.total.total).toEqual({ taken: 60, planned: 0 })
  })

  Vitest.it("leaves out declined, free, cancelled and all-day events, and a past draft's time", () => {
    const sheet = Timesheet.timesheet(
      source({
        events: [
          event("e1", "2026-11-16T09:00", "2026-11-16T10:00", { rsvp: "declined" }),
          event("e2", "2026-11-16T09:00", "2026-11-16T10:00", { showAs: "free" }),
          event("e3", "2026-11-16T09:00", "2026-11-16T10:00", { cancelled: true }),
          event("e4", "2026-11-16T00:00", "2026-11-17T00:00", { allDay: true }),
          event("e5", "2026-11-17T11:00", "2026-11-17T13:00", { draft: { refusal: null } })
        ]
      })
    )
    Vitest.expect(sheet.meetings.map((one) => [one.title, one.total])).toEqual([["Standup", { taken: 0, planned: 60 }]])
  })

  Vitest.it("holds only the chosen calendars' work blocks and meetings", () => {
    const sheet = Timesheet.timesheet(
      source({
        calendars: [consulting],
        blocks: [
          block("b1", "t1", "2026-11-17T13:00"),
          { ...block("b2", "t2", "2026-11-17T14:00"), calendar: personal }
        ],
        events: [
          event("e1", "2026-11-17T13:00", "2026-11-17T14:00", { block: "b1" }),
          event("e2", "2026-11-17T14:00", "2026-11-17T15:00", { block: "b2", calendar: personal }),
          event("e3", "2026-11-16T09:00", "2026-11-16T10:00", { title: "Client call" }),
          event("e4", "2026-11-16T10:00", "2026-11-16T11:00", { title: "Dentist", calendar: personal })
        ]
      })
    )
    Vitest.expect(sheet.projects.flatMap((one) => one.tasks.map((row) => row.task))).toEqual(["Design"])
    Vitest.expect(sheet.meetings.map((one) => one.title)).toEqual(["Client call"])
  })

  Vitest.it("adds up every row and every part both ways", () => {
    const sheet = Timesheet.timesheet(
      source({
        insights: { parts, workBlocks: { minutes: 60, blocks: [{ block: "b1", minutes: 60 }] } },
        blocks: [block("b1", "t1", "2026-11-16T09:00")],
        events: [event("e1", "2026-11-17T09:00", "2026-11-17T09:45")]
      })
    )
    Vitest.expect(cells(sheet.total)).toEqual([
      [60, 0],
      [45, 0]
    ])
    Vitest.expect(sheet.total.total).toEqual({ taken: 105, planned: 0 })
    Vitest.expect(Timesheet.rows(sheet).map((row) => [row.kind, row.name])).toEqual([
      ["project", "Website"],
      ["task", "Design"],
      ["meetings", null],
      ["meeting", "Standup"],
      ["total", null]
    ])
  })
})

const line = (taken: ReadonlyArray<number>): Timesheet.Line => ({
  cells: taken.map((minutes) => ({ taken: minutes, planned: 15 })),
  total: { taken: taken.reduce((all, minutes) => all + minutes, 0), planned: 30 }
})

Vitest.describe("the timesheet copied for a spreadsheet", () => {
  Vitest.it("puts each value of the time taken in its own cell, and an empty cell for none", () => {
    Vitest.expect(
      Timesheet.tsv(
        ["", "Mon", "Tue", "Total"],
        [
          { label: "Website", line: line([90, 0]) },
          { label: "Tab\there", line: line([0, 45]) }
        ],
        (minutes) => (minutes === 0 ? "" : String(minutes))
      )
    ).toBe("\tMon\tTue\tTotal\nWebsite\t90\t\t90\nTab here\t\t45\t45")
  })
})
