import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"
import * as Sample from "@/features/prototype/lib/sample"

/*
 * PROTOTYPE: invented past weeks for the Insights variants, from a quarter before the current one up to the sample week.
 * Every day is drawn from a hash of its date, so a reload shows the same history.
 */

const monday = Sample.days[0] ?? Prague.today()
const quarterMonth = Math.floor((Number(monday.slice(5, 7)) - 1) / 3) * 3 + 1
export const quarterStart = `${monday.slice(0, 4)}-${String(quarterMonth).padStart(2, "0")}-01`
/** A quarter earlier, so the first quarter shown has one to compare with. */
const historyStart = (() => {
  const date = new Date(`${quarterStart}T00:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() - 3)
  return date.toISOString().slice(0, 10)
})()

const chance = (seed: string) => {
  let hash = 2166136261
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return ((hash >>> 0) % 1000) / 1000
}

const pastDays = (() => {
  const all: Array<string> = []
  for (let day = historyStart; day < monday; day = Prague.addDays(day, 1)) all.push(day)
  return all
})()

const event = (
  id: string,
  calendar: number,
  title: string,
  day: string,
  from: string,
  to: string
): Api.EventEncoded => ({
  id,
  calendar,
  title,
  start: `${day}T${from}`,
  end: `${day}T${to}`,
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
  draft: null
})

const pastTask = (id: string, title: string, space: string, project: string | null): Api.TaskSummaryEncoded => ({
  id,
  title,
  status: "done",
  assignee: "owner",
  priority: "normal",
  deadline: null,
  estimate: null,
  project,
  space,
  created: `${quarterStart}T09:00`,
  updated: `${quarterStart}T09:00`,
  closed: `${quarterStart}T17:00`
})

/** The finished tasks the past weeks were spent on. */
export const tasks: ReadonlyArray<Api.TaskSummaryEncoded> = [
  pastTask("past-wireframes", "Sketch the portal wireframes", "work", "portal"),
  pastTask("past-api", "Draft the portal API", "work", "portal"),
  pastTask("past-ledger", "Design the ledger schema", "work", "billing"),
  pastTask("past-export", "Export last year's invoices", "work", "billing"),
  pastTask("past-review", "Review pull requests", "work", null),
  pastTask("past-scope", "Write the audit scope", "consulting", "audit"),
  pastTask("past-interviews", "Interview the client's admins", "consulting", "audit"),
  pastTask("past-garden", "Clear the garden", "personal", "house")
]

const titleOf = (task: string) => {
  const found = tasks.find((one) => one.id === task)
  const project = Sample.projects.find((one) => one.id === found?.project)
  return project === undefined ? (found?.title ?? task) : `${project.name}: ${found?.title}`
}

const calendarOf = (task: string) =>
  Sample.spaces.find((space) => space.id === tasks.find((one) => one.id === task)?.space)?.calendar ?? 1

const block = (id: string, task: string, day: string, from: string, to: string): Api.BlockEncoded => ({
  id,
  task,
  title: titleOf(task),
  calendar: calendarOf(task),
  start: `${day}T${from}`,
  end: `${day}T${to}`,
  state: "done"
})

const clock = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`

const workTasks = ["past-wireframes", "past-api", "past-ledger", "past-export", "past-review"]
const auditTasks = ["past-scope", "past-interviews"]

const dayOf = (day: string) => {
  const weekday = Prague.weekday(day)
  const roll = (what: string) => chance(`${day}-${what}`)
  const events: Array<Api.EventEncoded> = []
  const blocks: Array<Api.BlockEncoded> = []
  const audit = day >= Prague.addDays(quarterStart, 18)

  if (weekday >= 5) {
    if (roll("family") < 0.5) events.push(event(`h-${day}-family`, 4, "Family lunch", day, "12:00", "14:00"))
    if (roll("trip") < 0.2) events.push(event(`h-${day}-trip`, 4, "Trip to the mountains", day, "08:00", "18:00"))
    return { events, blocks }
  }

  events.push(event(`h-${day}-standup`, 1, "Stand-up", day, "09:00", "09:30"))
  if (weekday === 0 && roll("planning") < 0.5)
    events.push(event(`h-${day}-plan`, 1, "Sprint planning", day, "10:00", "11:30"))
  if (weekday === 1) events.push(event(`h-${day}-1on1`, 1, "1:1 with Jana", day, "14:00", "14:45"))
  if (weekday === 3 && roll("allhands") < 0.4) events.push(event(`h-${day}-all`, 1, "All-hands", day, "15:00", "16:00"))
  if (weekday === 4) events.push(event(`h-${day}-retro`, 1, "Retro", day, "14:00", "15:00"))
  if (audit && (weekday === 1 || weekday === 3) && roll("sync") < 0.7)
    events.push(event(`h-${day}-sync`, 3, "Audit sync", day, "10:00", "11:00"))
  if (audit && roll("client") < 0.25) events.push(event(`h-${day}-client`, 3, "Client call", day, "16:00", "17:00"))
  if ((weekday === 0 || weekday === 2) && roll("gym") < 0.7)
    events.push(event(`h-${day}-gym`, 2, "Gym", day, "07:00", "08:00"))
  if (roll("lunch") < 0.3) events.push(event(`h-${day}-lunch`, 2, "Lunch with friends", day, "12:00", "13:00"))

  const pool = audit && roll("pool") < 0.35 ? auditTasks : workTasks
  const pick = (what: string) => pool[Math.floor(roll(what) * pool.length)] ?? "signin"
  const morning = 30 * (2 + Math.floor(roll("am") * 4))
  const afternoon = 30 * (2 + Math.floor(roll("pm") * 5))
  blocks.push(block(`h-${day}-am`, pick("am-task"), day, "11:00", clock(11 * 60 + Math.min(morning, 60))))
  blocks.push(block(`h-${day}-pm`, pick("pm-task"), day, "15:00", clock(15 * 60 + afternoon)))
  if (roll("extra") < 0.3) blocks.push(block(`h-${day}-eve`, "past-garden", day, "18:00", "19:00"))
  return { events, blocks }
}

const generated = pastDays.map(dayOf)

export const events: ReadonlyArray<Api.EventEncoded> = generated.flatMap((one) => one.events)
export const blocks: ReadonlyArray<Api.BlockEncoded> = generated.flatMap((one) => one.blocks)
