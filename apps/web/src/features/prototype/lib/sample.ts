import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"

/*
 * PROTOTYPE: an invented week for the calendar-centric shell variants. Nothing here reaches the API.
 * The clock is pinned to Wednesday 10:40 of the current week, so every variant shows a week in progress.
 */

const monday = Prague.addDays(Prague.today(), -Prague.weekday(Prague.today()))
const at = (day: number, clock: string) => `${Prague.addDays(monday, day)}T${clock}`
const date = (day: number) => Prague.addDays(monday, day)

export const now = at(2, "10:40")
export const days: ReadonlyArray<string> = Array.from({ length: 7 }, (_unused, index) => date(index))
export const fortnight: ReadonlyArray<string> = Array.from({ length: 14 }, (_unused, index) => date(index))

export const calendars: ReadonlyArray<Api.CalendarEncoded> = [
  { id: 1, name: "Work", color: "oklch(51% 0.2 272)", writable: true, enabled: true },
  { id: 2, name: "Personal", color: "oklch(60% 0.15 152)", writable: true, enabled: true },
  { id: 3, name: "Consulting", color: "oklch(64% 0.16 55)", writable: true, enabled: true },
  { id: 4, name: "Family", color: "oklch(60% 0.17 350)", writable: false, enabled: true }
]

export const spaces: ReadonlyArray<Api.SpaceEncoded> = [
  { id: "work", name: "Work", color: "oklch(51% 0.2 272)", position: 0, calendar: 1, default: true, archived: false },
  {
    id: "personal",
    name: "Personal",
    color: "oklch(60% 0.15 152)",
    position: 1,
    calendar: 2,
    default: false,
    archived: false
  },
  {
    id: "consulting",
    name: "Consulting",
    color: "oklch(64% 0.16 55)",
    position: 2,
    calendar: 3,
    default: false,
    archived: false
  }
]

export const projects: ReadonlyArray<Api.ProjectEncoded> = [
  { id: "portal", space: "work", name: "Customer portal", status: "active", deadline: date(11), description: null },
  { id: "billing", space: "work", name: "Billing migration", status: "active", deadline: date(4), description: null },
  { id: "audit", space: "consulting", name: "Security audit", status: "active", deadline: date(9), description: null },
  { id: "house", space: "personal", name: "House", status: "active", deadline: null, description: null }
]

const event = (
  id: string,
  calendar: number,
  title: string,
  start: string,
  end: string,
  more: Partial<Api.EventEncoded> = {}
): Api.EventEncoded => ({
  id,
  calendar,
  title,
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

const person = (name: string, rsvp: Api.AttendeeEncoded["rsvp"], organizer = false): Api.AttendeeEncoded => ({
  name,
  email: `${name.toLowerCase().replace(" ", ".")}@example.com`,
  rsvp,
  organizer,
  optional: false
})

const standups = [0, 1, 2, 3, 4].map((day) =>
  event(`standup-${day}`, 1, "Stand-up", at(day, "09:00"), at(day, "09:30"), { recurring: true, location: "Teams" })
)

export const events: ReadonlyArray<Api.EventEncoded> = [
  ...standups,
  event("planning", 1, "Sprint planning", at(0, "10:00"), at(0, "11:30"), {
    location: "Room Vltava",
    attendees: [person("Jana Dvorak", "accepted", true), person("Tomas Novak", "accepted")]
  }),
  event("lunch-mon", 2, "Lunch with Petra", at(0, "12:00"), at(0, "13:00"), { location: "Bistro U Mostu" }),
  event("one-on-one", 1, "1:1 with Jana", at(1, "14:00"), at(1, "14:45"), { recurring: true }),
  event("audit-kickoff", 3, "Audit kick-off", at(1, "10:00"), at(1, "11:00"), {
    kind: "invitation",
    rsvp: "accepted",
    location: "Teams",
    attendees: [person("Martin Kral", "accepted", true), person("Eva Mala", "tentative")]
  }),
  event("design-review", 1, "Design review: portal sign-in", at(2, "11:30"), at(2, "12:30"), {
    location: "Room Labe",
    notes: "Walk through the three sign-in flows and pick one.",
    attendees: [person("Tomas Novak", "accepted", true), person("Jana Dvorak", "accepted")]
  }),
  event("dentist", 2, "Dentist", at(2, "16:00"), at(2, "17:00"), { location: "Dental clinic, Vinohrady" }),
  event("vendor-call", 3, "Vendor call: pen-test scope", at(3, "13:00"), at(3, "14:00"), {
    kind: "invitation",
    rsvp: "needsAction",
    showAs: "tentative",
    location: "Teams",
    attendees: [person("Martin Kral", "accepted", true)]
  }),
  event("all-hands", 1, "All-hands", at(3, "15:00"), at(3, "16:00"), { location: "Auditorium" }),
  event("billing-go-live", 1, "Billing go-live window", at(4, "08:00"), at(4, "09:00"), { showAs: "free" }),
  event("retro", 1, "Retro", at(4, "14:00"), at(4, "15:00"), { recurring: true }),
  event("demo-prep", 1, "Demo dry run", at(4, "10:30"), at(4, "11:00"), { draft: { refusal: null } }),
  event("school-play", 4, "School play", at(3, "17:30"), at(3, "19:00"), { location: "Primary school" }),
  event("trip", 4, "Weekend at the cottage", `${date(5)}T00:00`, `${date(7)}T00:00`, { allDay: true }),
  event("release-freeze", 1, "Release freeze", `${date(4)}T00:00`, `${date(5)}T00:00`, { allDay: true, showAs: "free" })
]

const task = (
  id: string,
  title: string,
  more: Partial<Api.TaskSummaryEncoded> & Pick<Api.TaskSummaryEncoded, "space">
): Api.TaskSummaryEncoded => ({
  id,
  title,
  status: "todo",
  assignee: "owner",
  priority: "normal",
  deadline: null,
  estimate: 60,
  project: null,
  created: at(-3, "09:00"),
  updated: at(1, "09:00"),
  closed: null,
  ...more
})

export const tasks: ReadonlyArray<Api.TaskSummaryEncoded> = [
  task("signin", "Build the portal sign-in flow", {
    space: "work",
    project: "portal",
    status: "in_progress",
    priority: "high",
    deadline: date(3),
    estimate: 360
  }),
  task("invoices", "Migrate open invoices to the new ledger", {
    space: "work",
    project: "billing",
    priority: "urgent",
    deadline: date(4),
    estimate: 240
  }),
  task("runbook", "Write the billing go-live runbook", {
    space: "work",
    project: "billing",
    deadline: date(3),
    estimate: 90
  }),
  task("roles", "Map portal roles to permissions", { space: "work", project: "portal", estimate: 120 }),
  task("empty-states", "Design empty states for the portal", {
    space: "work",
    project: "portal",
    priority: "low",
    estimate: 90
  }),
  task("threat-model", "Draft the threat model", {
    space: "consulting",
    project: "audit",
    priority: "high",
    deadline: date(4),
    estimate: 180
  }),
  task("findings", "Review the scanner findings", {
    space: "consulting",
    project: "audit",
    status: "review",
    assignee: "researcher",
    estimate: 45
  }),
  task("offer", "Reply to the pen-test offer", {
    space: "consulting",
    project: "audit",
    deadline: date(2),
    estimate: 30
  }),
  task("expenses", "File October expenses", { space: "work", status: "blocked", deadline: date(1), estimate: 30 }),
  task("summary", "Summarise the vendor contract", {
    space: "work",
    status: "review",
    assignee: "researcher",
    estimate: 20
  }),
  task("reschedule", "Move Friday's retro after the go-live", {
    space: "work",
    status: "review",
    assignee: "scheduler",
    estimate: 10
  }),
  task("boiler", "Book the boiler service", { space: "personal", project: "house", deadline: date(5), estimate: 15 }),
  task("gift", "Order a birthday gift for dad", {
    space: "personal",
    priority: "high",
    deadline: date(6),
    estimate: 20
  }),
  task("idea-export", "Portal: export a statement as PDF?", { space: "work", status: "inbox", estimate: null }),
  task("idea-insurance", "Compare home insurance offers", { space: "personal", status: "inbox", estimate: null }),
  task("onboarding", "Polish the onboarding checklist", {
    space: "work",
    project: "portal",
    status: "done",
    closed: at(1, "16:30"),
    estimate: 60
  })
]

const titles = new Map(
  tasks.map((one) => {
    const project = projects.find((candidate) => candidate.id === one.project)
    return [one.id, project === undefined ? one.title : `${project.name}: ${one.title}`]
  })
)

const calendarOf = (id: string) =>
  spaces.find((space) => space.id === tasks.find((one) => one.id === id)?.space)?.calendar ?? 1

const block = (
  id: string,
  taskId: string,
  start: string,
  end: string | null,
  state: Api.BlockEncoded["state"]
): Api.BlockEncoded => ({
  id,
  task: taskId,
  title: titles.get(taskId) ?? taskId,
  calendar: calendarOf(taskId),
  start,
  end,
  state
})

export const blocks: ReadonlyArray<Api.BlockEncoded> = [
  block("b1", "onboarding", at(0, "13:30"), at(0, "14:30"), "done"),
  block("b2", "signin", at(0, "14:30"), at(0, "17:00"), "done"),
  block("b3", "signin", at(1, "11:15"), at(1, "12:30"), "done"),
  block("b4", "threat-model", at(1, "15:00"), at(1, "16:30"), "done"),
  block("b5", "signin", at(2, "10:05"), null, "running"),
  block("b6", "runbook", at(2, "13:30"), at(2, "15:00"), "planned"),
  block("b7", "invoices", at(3, "09:30"), at(3, "12:00"), "planned"),
  block("b8", "threat-model", at(4, "11:30"), at(4, "13:00"), "draft"),
  block("b9", "boiler", at(4, "13:15"), at(4, "13:30"), "planned"),
  block("b10", "roles", at(7, "09:30"), at(7, "11:30"), "planned"),
  block("b11", "threat-model", at(8, "13:00"), at(8, "14:30"), "planned"),
  block("b12", "signin", at(9, "09:30"), at(9, "11:00"), "draft")
]
