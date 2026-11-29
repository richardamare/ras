import { assert, describe, layer } from "@effect/vitest"
import * as DateTime from "effect/DateTime"
import * as Effect from "effect/Effect"
import * as Calendar from "@ras/calendar"
import * as Time from "@ras/kernel/Time"
import * as Suite from "../src/Suite.ts"
import type * as Browser from "../src/Browser.ts"

const personal = Calendar.CalendarId.make(101)
const work = Calendar.CalendarId.make(201)

const day = (days: number) => Effect.map(DateTime.now, (now) => Time.addDays(Time.pragueDateOf(now), days))
const at = (date: Time.PragueDate, clock: string) => Time.PragueLocal.make(`${date}T${clock}`)

const clock = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}`

interface Shown {
  readonly calendar: number
  readonly title: string
  readonly start: string
  readonly end: string
  readonly block?: string
}

const event = (shown: Shown) => ({
  id: `${shown.calendar}.${shown.start.slice(0, 10).replaceAll("-", "")}.${crypto.randomUUID()}`,
  calendar: shown.calendar,
  title: shown.title,
  start: shown.start,
  end: shown.end,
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
  block: shown.block ?? null,
  draft: null
})

/**
 * The sample calendars take no writes, so the events reach the calendar on the way to the page, and each block's taken
 * time reaches the Insights of the periods that hold it.
 */
const showOnTheWay = (
  page: Browser.Page,
  shown: ReadonlyArray<Shown>,
  taken: ReadonlyArray<{ readonly block: string; readonly date: string; readonly minutes: number }>
) =>
  Effect.promise(async () => {
    await page.raw.route("**/calendar/events?*", async (route) => {
      const response = await route.fetch()
      await route.fulfill({ response, json: [...(await response.json()), ...shown.map(event)] })
    })
    await page.raw.route("**/calendar/insights?*", async (route) => {
      const response = await route.fetch()
      const insights = await response.json()
      const counts = new URL(route.request().url()).searchParams.getAll("calendar").includes(String(personal))
      const held = counts ? taken.filter((one) => insights.first <= one.date && one.date <= insights.last) : []
      const minutes = held.reduce((all, one) => all + one.minutes, 0)
      await route.fulfill({
        response,
        json: {
          ...insights,
          taken: insights.taken + minutes,
          workBlocks: {
            minutes: insights.workBlocks.minutes + minutes,
            blocks: [...insights.workBlocks.blocks, ...held.map((one) => ({ block: one.block, minutes: one.minutes }))]
          }
        }
      })
    })
  })

/** A project and a task in a space that writes its work blocks to the Personal calendar. */
const projectTask = (more: { readonly deadline?: Time.PragueDate; readonly estimate?: number } = {}) =>
  Effect.gen(function* () {
    const client = yield* Suite.owner
    const added = yield* client.work.addSpace({ payload: { name: Suite.unique("Space"), color: "#33aa66" } })
    const space = yield* client.work.changeSpace({ params: { id: added.id }, payload: { calendar: personal } })
    const project = yield* client.work.addProject({ payload: { name: Suite.unique("Website"), space: space.id } })
    const task = yield* client.work.addTask({
      payload: { title: Suite.unique("Landing page"), space: space.id, project: project.id, ...more }
    })
    return { client, project, task }
  })

describe("the console's insights", () => {
  layer(Suite.layer, { excludeTestServices: true })("in Chromium", (it) => {
    it.effect("totals a ticked calendar's month and splits its work blocks by project and task", () =>
      Effect.gen(function* () {
        const { client, project, task } = yield* projectTask()
        const date = yield* day(-1)
        const block = yield* client.work.add({
          payload: { task: task.id, start: at(date, "07:00"), end: at(date, "08:30") }
        })

        const page = yield* Suite.signedInPage
        yield* showOnTheWay(page, [], [{ block: block.id, date, minutes: 90 }])
        yield* page.goto(`/insights?date=${date}`)
        yield* page.getByText("No calendar is ticked").waitFor()

        yield* page.getByRole("checkbox", { name: "Personal" }).click()
        yield* page.waitForURL((url) => url.searchParams.get("calendar") === String(personal))
        const periods = page.getByRole("group", { name: "Period" })
        yield* periods.getByRole("button", { name: "Month" }).click()
        yield* page.waitForURL((url) => url.searchParams.get("period") === "month")

        const insights = yield* client.calendar.insights({ query: { kind: "month", date, calendar: personal } })
        yield* page
          .getByRole("region", { name: "Taken" })
          .getByText(clock(insights.taken + 90), { exact: true })
          .waitFor()
        const blocks = page.getByRole("region", { name: "Work blocks" })
        yield* blocks.getByRole("listitem").filter({ hasText: project.name }).getByText("1:30").waitFor()
        yield* blocks.getByRole("listitem").filter({ hasText: task.title }).getByText("1.5 h").waitFor()
      })
    )

    it.effect("charts the week by day and calendar beside the previous week, and lists the loose ends", () =>
      Effect.gen(function* () {
        const yesterday = yield* day(-1)
        const { client, task } = yield* projectTask({ deadline: yesterday, estimate: 30 })
        yield* client.work.add({
          payload: { task: task.id, start: at(yesterday, "06:00"), end: at(yesterday, "07:00") }
        })
        const today = yield* day(0)

        const page = yield* Suite.signedInPage
        yield* page.goto(`/insights?date=${today}&calendar=${personal}`)

        const chart = page.getByRole("region", { name: "By day" })
        yield* chart.getByRole("list", { name: "Calendars" }).getByText("Personal").waitFor()
        assert.strictEqual(yield* chart.getByRole("img").count, 7)
        yield* chart.getByText("Still planned").waitFor()
        yield* page.getByRole("region", { name: "Taken" }).getByText("Previous week").waitFor()
        yield* page.getByRole("region", { name: "Still planned" }).getByText("Previous week").waitFor()

        const looseEnds = page.getByRole("region", { name: "Loose ends" })
        yield* looseEnds
          .getByRole("listitem")
          .filter({ hasText: "Tasks past their deadline" })
          .getByText(task.title)
          .waitFor()
        yield* looseEnds
          .getByRole("listitem")
          .filter({ hasText: "Tasks over their estimate" })
          .getByText("1:00 of 0:30")
          .waitFor()

        yield* page.getByRole("group", { name: "Period" }).getByRole("button", { name: "Quarter" }).click()
        yield* page.getByRole("region", { name: "By month" }).getByRole("list", { name: "Calendars" }).waitFor()
        assert.strictEqual(yield* page.getByRole("region", { name: "By month" }).getByRole("img").count, 3)
      })
    )

    it.effect("reads the period as a timesheet of the chosen calendars, and copies it for a spreadsheet", () =>
      Effect.gen(function* () {
        const { client, project, task } = yield* projectTask()
        const past = yield* day(-1)
        const next = yield* day(7)
        const done = yield* client.work.add({
          payload: { task: task.id, start: at(past, "07:00"), end: at(past, "08:30") }
        })
        const planned = yield* client.work.add({
          payload: { task: task.id, start: at(next, "07:00"), end: at(next, "08:00") }
        })
        const call = Suite.unique("Client call")
        const elsewhere = Suite.unique("Review")

        const page = yield* Suite.signedInPage
        yield* Effect.promise(() => page.raw.context().grantPermissions(["clipboard-read", "clipboard-write"]))
        yield* showOnTheWay(
          page,
          [
            { calendar: personal, title: task.title, start: done.start, end: done.end ?? done.start, block: done.id },
            {
              calendar: personal,
              title: task.title,
              start: planned.start,
              end: planned.end ?? planned.start,
              block: planned.id
            },
            { calendar: personal, title: call, start: at(past, "10:00"), end: at(past, "10:45") },
            { calendar: work, title: elsewhere, start: at(past, "12:00"), end: at(past, "13:00") }
          ],
          [{ block: done.id, date: past, minutes: 90 }]
        )
        yield* page.goto(`/insights?date=${past}&calendar=${personal}`)
        yield* page.getByRole("group", { name: "View" }).getByRole("button", { name: "Timesheet" }).click()
        yield* page.waitForURL((url) => url.searchParams.get("view") === "timesheet")

        const sheet = page.getByRole("table", { name: "Timesheet" })
        const row = (name: string) =>
          sheet.getByRole("row").filter({ has: page.getByRole("rowheader", { name, exact: true }) })
        yield* row(project.name).getByRole("cell").last().getByText("1:30").waitFor()
        yield* row(task.title).getByRole("cell").last().getByText("1:30").waitFor()
        yield* row("Meetings").waitFor()
        yield* row(call).getByRole("cell").last().getByText("0:45").waitFor()
        assert.strictEqual(yield* row(elsewhere).count, 0)

        yield* page.getByRole("group", { name: "Hours as" }).getByRole("button", { name: "Decimal" }).click()
        yield* row(task.title).getByRole("cell").last().getByText("1.50").waitFor()
        yield* row(call).getByRole("cell").last().getByText("0.75").waitFor()

        yield* page.getByRole("button", { name: "Copy for a spreadsheet" }).click()
        yield* page.getByRole("button", { name: "Copied" }).waitFor()
        const copied = yield* Effect.promise(() => page.raw.evaluate(() => navigator.clipboard.readText()))
        const lines = copied.split("\n").map((line) => line.split("\t"))
        assert.deepStrictEqual(lines[0]?.slice(-1), ["Total"])
        const taskLine = lines.find((cells) => cells[0] === task.title)
        assert.strictEqual(taskLine?.length, 9)
        assert.strictEqual(taskLine?.filter((cell) => cell === "1.50").length, 2)

        yield* page.goto(`/insights?view=timesheet&date=${next}&calendar=${personal}`)
        yield* row(task.title).getByRole("cell").last().getByText("+1:00").waitFor()

        yield* page.getByRole("group", { name: "Period" }).getByRole("button", { name: "Month" }).click()
        yield* page.waitForURL(
          (url) => url.searchParams.get("period") === "month" && url.searchParams.get("view") === "timesheet"
        )
        yield* sheet.getByRole("columnheader", { name: "Total" }).waitFor()
      })
    )
  })
})
