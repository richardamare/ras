import { assert, describe, layer } from "@effect/vitest"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Schedule from "effect/Schedule"
import * as Calendar from "@ras/calendar"
import * as Time from "@ras/kernel/Time"
import * as Browser from "../src/Browser.ts"
import * as Suite from "../src/Suite.ts"

const personal = Calendar.CalendarId.make(101)
const work = Calendar.CalendarId.make(201)

const day = (days: number) => Effect.map(DateTime.now, (now) => Time.addDays(Time.pragueDateOf(now), days))
const at = (date: Time.PragueDate, clock: string) => Time.PragueLocal.make(`${date}T${clock}`)

/** Polls `read` until what it answers holds what `done` looks for. */
const becomes = <A, E, R>(read: Effect.Effect<A, E, R>, done: (found: A) => boolean) =>
  Effect.repeat(read, { until: done, schedule: Schedule.spaced(Duration.millis(100)), times: 50 })

/** The sample's event titled `title` in `calendar` on `date`. */
const sampleEvent = (title: string, calendar: Calendar.CalendarId, date: Time.PragueDate) =>
  Effect.gen(function* () {
    const client = yield* Suite.owner
    const events = yield* client.calendar.events({ query: { from: at(date, "00:00"), to: at(date, "23:59") } })
    return events.find((event) => event.title === title && event.calendar === calendar)!
  })

const workSpace = Effect.gen(function* () {
  const client = yield* Suite.owner
  const space = yield* client.work.addSpace({ payload: { name: Suite.unique("Space"), color: "#33aa66" } })
  return yield* client.work.changeSpace({ params: { id: space.id }, payload: { calendar: personal } })
})

/** The blocks of `task` on `date`. */
const blocksOf = (task: string, date: Time.PragueDate) =>
  Effect.flatMap(Suite.owner, (client) =>
    Effect.map(client.work.blocks({ query: { from: at(date, "00:00"), to: at(date, "23:59") } }), (blocks) =>
      blocks.filter((block) => block.task === task)
    )
  )

/** The panel beside the grid. */
const panelOf = (page: Browser.Page) => page.getByRole("complementary", { name: "Plan, inbox and review" })

/** A task card in the panel, by its title. */
const cardOf = (page: Browser.Page, title: string) => panelOf(page).locator("li").filter({ hasText: title })

/** Waits for the task titled `title` to open in the panel, and checks no task dialog opened over the page. */
const taskInPanel = (page: Browser.Page, title: string) =>
  Effect.gen(function* () {
    yield* panelOf(page).getByRole("heading", { name: title }).waitFor()
    assert.strictEqual(yield* page.getByRole("dialog").count, 0)
  })

describe("the console's calendar", () => {
  layer(Suite.layer, { excludeTestServices: true })("in Chromium", (it) => {
    it.effect("switches between the day, week and month views and steps through time", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        yield* page.goto("/")
        const views = page.getByRole("group", { name: "View" })
        yield* views.getByRole("button", { name: "Week", pressed: true }).waitFor()

        yield* views.getByRole("button", { name: "Month" }).click()
        yield* views.getByRole("button", { name: "Month", pressed: true }).waitFor()
        yield* page.waitForURL((url) => url.searchParams.get("view") === "month")
        yield* page.getByRole("button", { name: "Next month" }).click()
        yield* page.waitForURL((url) => url.searchParams.has("date"))
        yield* page.getByRole("button", { name: "Today", exact: true }).click()

        yield* views.getByRole("button", { name: "Day" }).click()
        yield* page.getByText("Standup").first().waitFor()
        yield* page.getByRole("button", { name: "Next day" }).click()
        yield* page.getByRole("button", { name: "Previous day" }).click()
        yield* page.getByRole("button", { name: "Today", exact: true, disabled: true }).waitFor()
      })
    )

    it.effect("opens an event from its address, edits it, and refuses edits to a read-only one", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const date = yield* day(2)
        const dentist = yield* sampleEvent("Dentist", personal, date)
        const page = yield* Suite.signedInPage
        yield* page.goto(`/?view=day&date=${date}&item=${dentist.id}`)

        yield* page.getByRole("button", { name: "Edit" }).click()
        const dialog = page.getByRole("dialog", { name: "Dentist" })
        yield* dialog.getByLabel("Location").fill("Second floor")
        yield* dialog.getByRole("button", { name: "Save" }).click()
        yield* dialog.waitFor({ state: "detached" })
        yield* becomes(
          client.calendar.event({ params: { id: dentist.id } }),
          (event) => event.location === "Second floor"
        )

        const standup = yield* sampleEvent("Standup", work, date)
        yield* page.goto(`/?view=day&date=${date}&item=${standup.id}`)
        yield* page.getByText("Work takes no changes from ras").waitFor()
        yield* page.getByRole("button", { name: "Edit" }).waitFor({ state: "detached" })
      })
    )

    it.effect("wraps an event's long unbroken title and notes inside the panel", () =>
      Effect.gen(function* () {
        const date = yield* day(3)
        const gym = yield* sampleEvent("Gym", personal, date)
        const page = yield* Suite.signedInPage
        yield* Effect.promise(() =>
          page.raw.route("**/calendar/events?*", async (route) => {
            const response = await route.fetch()
            const events: ReadonlyArray<{ id: string }> = await response.json()
            await route.fulfill({
              response,
              json: events.map((event) =>
                event.id === gym.id
                  ? {
                      ...event,
                      title: `Sync-${"x".repeat(80)}`,
                      notes: `${"\\_".repeat(60)}\n\nJoin: https://teams.microsoft.com/meet/${"7".repeat(40)}?p=${"Q".repeat(40)}`
                    }
                  : event
              )
            })
          })
        )
        yield* page.goto(`/?view=day&date=${date}&item=${gym.id}`)
        const panel = panelOf(page)
        yield* panel.getByText("Join:", { exact: false }).waitFor()

        const overflow = yield* Effect.promise(() =>
          panel.raw.evaluate((content) => {
            const edge = content.getBoundingClientRect().right
            return Math.max(
              0,
              ...[...content.querySelectorAll("*")].map((each) => each.getBoundingClientRect().right - edge)
            )
          })
        )
        assert.strictEqual(overflow, 0)
      })
    )

    it.effect("answers an invitation from its detail", () =>
      Effect.gen(function* () {
        const date = yield* day(2)
        const review = yield* sampleEvent("Quarterly review", work, date)
        const page = yield* Suite.signedInPage
        yield* page.goto(`/?view=day&date=${date}&item=${review.id}`)

        yield* page.getByText("Your reply:").waitFor()
        yield* page.getByRole("button", { name: "Maybe" }).click()
        yield* page.getByText("The change was not saved.").waitFor({ state: "detached" })
      })
    )

    it.effect(
      "keeps new events as drafts with Draft on, confirms one, discards the other, and turns Draft off each time",
      () =>
        Effect.gen(function* () {
          const client = yield* Suite.owner
          const page = yield* Suite.signedInPage
          yield* page.goto("/")
          // The toolbar mounts again once the calendars load, which resets the toggle, so it is pressed after that.
          yield* page.getByRole("button", { name: "Calendars" }).waitFor()
          yield* page.getByRole("button", { name: "Draft", exact: true }).click()
          yield* page.getByRole("button", { name: "Draft", exact: true, pressed: true }).waitFor()

          const create = (title: string) =>
            Effect.gen(function* () {
              yield* page.getByRole("button", { name: "New event" }).click()
              const dialog = page.getByRole("dialog", { name: "New draft event" })
              yield* dialog.getByLabel("Title").fill(title)
              yield* dialog.getByRole("button", { name: "Create" }).click()
              yield* dialog.waitFor({ state: "detached" })
              yield* page.getByText(title).first().waitFor()
            })

          const kept = Suite.unique("Kept draft")
          yield* create(kept)
          yield* page.getByText("1 draft in view").waitFor()
          yield* page.getByRole("button", { name: "Confirm all drafts" }).click()
          yield* page.getByText(kept).first().waitFor({ state: "detached" })
          yield* page.getByRole("button", { name: "Draft", exact: true, pressed: false }).waitFor()

          yield* page.getByRole("button", { name: "Draft", exact: true }).click()
          const dropped = Suite.unique("Dropped draft")
          yield* create(dropped)
          yield* page.getByRole("button", { name: "Discard all drafts" }).click()
          yield* page
            .getByRole("dialog", { name: "Discard every draft?" })
            .getByRole("button", { name: "Discard all drafts" })
            .click()
          yield* page.getByText(dropped).first().waitFor({ state: "detached" })
          yield* page.getByRole("button", { name: "Draft", exact: true, pressed: false }).waitFor()

          const today = yield* day(0)
          const events = yield* client.calendar.events({
            query: { from: at(today, "00:00"), to: at(Time.addDays(today, 7), "00:00") }
          })
          assert.isFalse(events.some((event) => event.title === dropped))
        })
    )

    it.effect("creates a repeating event in a writable calendar from the new-event dialog", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        yield* page.goto("/")
        yield* page.getByRole("button", { name: "New event" }).click()
        const dialog = page.getByRole("dialog", { name: "New event" })
        yield* dialog.getByLabel("Title").fill(Suite.unique("Yoga"))
        yield* dialog.getByRole("combobox", { name: "Repeat" }).click()
        yield* page.getByRole("option", { name: "Every day" }).click()
        yield* dialog.getByRole("button", { name: "Create" }).click()
        yield* dialog.waitFor({ state: "detached" })
        yield* page.getByText("The change was not saved.").waitFor({ state: "detached" })
      })
    )

    it.effect("hides a calendar's events with the calendar filter", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        yield* page.goto(`/?view=day&date=${yield* day(1)}`)
        yield* page.getByText("Lunch").first().waitFor()

        yield* page.getByRole("button", { name: "Calendars" }).click()
        yield* page.getByRole("checkbox", { name: "Personal" }).click()
        yield* page.getByText("Lunch").first().waitFor({ state: "detached" })
        yield* page.getByRole("button", { name: /Calendars 3\/4/ }).waitFor()

        yield* page.getByRole("checkbox", { name: "Personal" }).click()
        yield* page.getByText("Lunch").first().waitFor()
      })
    )

    it.effect("fills the column of a day a busy all-day event takes, and leaves a free one's day as it is", () =>
      Effect.gen(function* () {
        const date = yield* day(5)
        const page = yield* Suite.signedInPage
        const filled = Effect.gen(function* () {
          yield* page.goto(`/?view=week&date=${date}`)
          yield* page.getByText("Holiday").first().waitFor()
          return yield* Effect.promise(() =>
            page.raw
              .locator(`[data-day-column="${date}"]`)
              .evaluate((column) => column.classList.contains("calendar-day-fill"))
          )
        })
        assert.isFalse(yield* filled)

        // The sample's Holiday is free, so the API's answer marks it busy on its way to the page.
        yield* Effect.promise(() =>
          page.raw.route("**/calendar/events?*", async (route) => {
            const response = await route.fetch()
            const events: ReadonlyArray<{ readonly title: string }> = await response.json()
            await route.fulfill({
              response,
              json: events.map((event) => (event.title === "Holiday" ? { ...event, showAs: "busy" } : event))
            })
          })
        )
        assert.isTrue(yield* filled)
      })
    )

    it.effect("shows the week grid with the panel beside it, open on Plan", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        yield* page.goto("/")
        yield* page.locator("[data-day-column]").first().waitFor()
        yield* panelOf(page).getByRole("tab", { name: /^Plan/, selected: true }).waitFor()
        yield* panelOf(page).getByText("Drag a task onto the grid to plan a work block.").waitFor()
      })
    )

    it.effect("lists the owner's tasks that still need time under their deadlines, and leaves the rest out", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const due = yield* client.work.addTask({
          payload: { title: Suite.unique("Due soon"), space: space.id, deadline: yield* day(0), estimate: 60 }
        })
        const undated = yield* client.work.addTask({ payload: { title: Suite.unique("Undated"), space: space.id } })
        const covered = yield* client.work.addTask({
          payload: { title: Suite.unique("Covered"), space: space.id, estimate: 60 }
        })
        const date = yield* day(64)
        yield* client.work.add({ payload: { task: covered.id, start: at(date, "09:00"), end: at(date, "10:00") } })
        const page = yield* Suite.signedInPage
        yield* page.goto("/")

        const panel = panelOf(page)
        yield* panel.getByRole("region", { name: "Due this week" }).getByText(due.title).waitFor()
        yield* panel.getByRole("region", { name: "No deadline" }).getByText(undated.title).waitFor()
        assert.strictEqual(yield* panel.getByText(covered.title).count, 0)
      })
    )

    it.effect("plans a task by dragging it from Plan onto a day, and its remaining time drops", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const task = yield* client.work.addTask({
          payload: { title: Suite.unique("Dropped in"), space: space.id, estimate: 120 }
        })
        const date = yield* day(60)
        const page = yield* Suite.signedInPage
        yield* page.goto(`/?view=day&date=${date}`)

        const card = cardOf(page, task.title)
        yield* card.getByText("2:00 left").waitFor()
        yield* card.dragTo(page.locator(`[data-day-column="${date}"]`))

        const planned = yield* becomes(blocksOf(task.id, date), (blocks) => blocks.length === 1)
        assert.strictEqual(planned[0]!.state, "planned")
        yield* card.getByText("1:00 left").waitFor()
      })
    )

    it.effect("keeps a task in Plan and shows the reason when the API refuses to plan it", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const task = yield* client.work.addTask({
          payload: { title: Suite.unique("Refused"), space: space.id, estimate: 60 }
        })
        const date = yield* day(65)
        const page = yield* Suite.signedInPage
        yield* Effect.promise(() =>
          page.raw.route("**/work/blocks", (route) =>
            route.request().method() === "POST"
              ? route.fulfill({
                  status: 409,
                  json: { _tag: "Refused", code: "test", reason: "The calendar is full that day." }
                })
              : route.fallback()
          )
        )
        yield* page.goto(`/?view=day&date=${date}`)

        yield* cardOf(page, task.title).dragTo(page.locator(`[data-day-column="${date}"]`))
        yield* page.getByText("The calendar is full that day.").waitFor()
        yield* cardOf(page, task.title).getByText("1:00 left").waitFor()
        assert.strictEqual((yield* blocksOf(task.id, date)).length, 0)
      })
    )

    it.effect("lists invitations and inbox tasks under Inbox, and accepts an invitation there", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const captured = yield* client.work.addTask({
          payload: { title: Suite.unique("Captured"), space: space.id, status: "inbox" }
        })
        const date = yield* day(2)
        const review = yield* sampleEvent("Quarterly review", work, date)
        const page = yield* Suite.signedInPage
        // The sample calendar keeps no replies, so once one is sent the API's answer carries it to the page.
        let replied = false
        yield* Effect.promise(() =>
          page.raw.route(`**/calendar/events/${review.id}/reply`, (route) => {
            replied = true
            return route.fallback()
          })
        )
        yield* Effect.promise(() =>
          page.raw.route("**/calendar/events?*", async (route) => {
            const response = await route.fetch()
            const events: ReadonlyArray<{ readonly id: string }> = await response.json()
            await route.fulfill({
              response,
              json: events.map((event) => (replied && event.id === review.id ? { ...event, rsvp: "accepted" } : event))
            })
          })
        )
        yield* page.goto(`/?view=week&date=${date}`)

        const panel = panelOf(page)
        yield* panel.getByRole("tab", { name: /^Inbox/ }).click()
        yield* panel.getByRole("region", { name: "Captured, not sorted" }).getByText(captured.title).waitFor()
        const invitations = panel.getByRole("region", { name: "Invitations to answer" })
        yield* invitations.getByText("Quarterly review").waitFor()
        yield* page.locator(`[data-item="${review.id}"][data-rsvp="needsAction"]`).waitFor()

        yield* invitations.getByRole("button", { name: "Accept: Quarterly review" }).click()
        yield* invitations.getByText("Quarterly review").waitFor({ state: "detached" })
        yield* page.locator(`[data-item="${review.id}"][data-rsvp="accepted"]`).waitFor()
      })
    )

    it.effect("lists the tasks in review under Review", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("Checked"), space: space.id } })
        yield* client.work.changeTask({ params: { id: task.id }, payload: { status: "review", comment: "Check it." } })
        const page = yield* Suite.signedInPage
        yield* page.goto("/")

        yield* panelOf(page)
          .getByRole("tab", { name: /^Review/ })
          .click()
        yield* panelOf(page).getByRole("region", { name: "Agents wait for you" }).getByText(task.title).waitFor()
      })
    )

    it.effect("opens an event selected on the grid in the panel, and closes it back to the tabs", () =>
      Effect.gen(function* () {
        const date = yield* day(2)
        const dentist = yield* sampleEvent("Dentist", personal, date)
        const page = yield* Suite.signedInPage
        yield* page.goto(`/?view=week&date=${date}`)

        yield* page.locator(`[data-item="${dentist.id}"]`).click()
        const panel = panelOf(page)
        yield* panel.getByRole("heading", { name: "Dentist" }).waitFor()
        yield* page.waitForURL((url) => url.searchParams.get("item") === dentist.id)

        yield* panel.getByRole("button", { name: "Back to Plan" }).click()
        yield* panel.getByRole("tab", { name: /^Plan/, selected: true }).waitFor()
        yield* panel.getByRole("heading", { name: "Dentist" }).waitFor({ state: "detached" })
      })
    )

    it.effect("opens a task card in the panel, and goes back to the tab it came from", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("Looked at"), space: space.id } })
        yield* client.work.changeTask({ params: { id: task.id }, payload: { status: "review", comment: "Look." } })
        const page = yield* Suite.signedInPage
        yield* page.goto("/")

        const panel = panelOf(page)
        yield* panel.getByRole("tab", { name: /^Review/ }).click()
        yield* cardOf(page, task.title).click()
        yield* taskInPanel(page, task.title)
        yield* panel.getByText("Look.").waitFor()
        yield* page.waitForURL((url) => url.searchParams.get("task") === task.id)

        yield* panel.getByRole("button", { name: "Back to Review" }).click()
        yield* panel.getByRole("tab", { name: /^Review/, selected: true }).waitFor()
        yield* panel.getByRole("heading", { name: task.title }).waitFor({ state: "detached" })
        yield* page.waitForURL((url) => !url.searchParams.has("task"))
      })
    )

    it.effect("opens the task the address names in the panel, and starts, stops and finishes it there", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("Linked"), space: space.id } })
        const page = yield* Suite.signedInPage
        yield* page.goto(`/?task=${task.id}`)
        yield* taskInPanel(page, task.title)

        const panel = panelOf(page)
        yield* panel.getByRole("button", { name: "Start" }).click()
        const running = yield* becomes(client.work.running(), (found) => found?.task === task.id)
        yield* panel.getByText("Running", { exact: true }).waitFor()
        yield* panel.getByRole("button", { name: "Stop" }).click()
        yield* becomes(client.work.running(), (found) => found === null)
        // A stopped block lasts a minute at least; removing it frees that minute for the other tests' timers.
        yield* client.work.remove({ params: { id: running!.id } })

        yield* panel.getByRole("checkbox", { name: `Mark done: ${task.title}` }).click()
        yield* Effect.repeat(client.work.task({ params: { id: task.id } }), {
          until: (found) => found.status === "done",
          schedule: Schedule.spaced(Duration.millis(200)),
          times: 50
        })
      })
    )

    it.effect("opens the running block's task from the header in the panel", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("Ticking"), space: space.id } })
        const block = yield* client.work.start({ payload: { task: task.id } })
        const page = yield* Suite.signedInPage
        yield* page.goto("/")

        yield* page
          .getByRole("banner")
          .getByRole("status", { name: "Running work block" })
          .getByRole("button", { name: task.title })
          .click()
        yield* taskInPanel(page, task.title)

        yield* client.work.stop()
        yield* client.work.remove({ params: { id: block.id } })
      })
    )

    it.effect("shows a deadline this week in the all-day row, and opens its task from there", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const date = yield* day(66)
        const task = yield* client.work.addTask({
          payload: { title: Suite.unique("Due Friday"), space: space.id, deadline: date }
        })
        const page = yield* Suite.signedInPage
        yield* page.goto(`/?view=week&date=${date}`)

        yield* page.getByRole("button", { name: `Deadline: ${task.title}` }).click()
        yield* taskInPanel(page, task.title)
      })
    )

    it.effect("shows the hours of work and of meetings in the week", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("Counted"), space: space.id } })
        const date = yield* day(120)
        yield* client.work.add({ payload: { task: task.id, start: at(date, "09:00"), end: at(date, "11:30") } })
        const page = yield* Suite.signedInPage
        yield* page.goto(`/?view=week&date=${date}`)
        yield* page.getByText("2:30 work · 0:00 meetings this week").waitFor()

        yield* page.goto(`/?view=week&date=${yield* day(1)}`)
        yield* page.getByText(/^\d+:\d\d work · [1-9]\d*:\d\d meetings this week$/).waitFor()
      })
    )

    it.effect("starts work on a block's task from its detail, and stops the running block there", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("Kicked off"), space: space.id } })
        const date = yield* day(62)
        const block = yield* client.work.add({
          payload: { task: task.id, start: at(date, "09:00"), end: at(date, "10:00") }
        })
        const page = yield* Suite.signedInPage
        yield* page.goto(`/?view=day&date=${date}&item=${block.id}`)

        yield* page.getByText("Planned work block").waitFor()
        yield* page.getByRole("button", { name: "Start" }).click()
        const running = yield* becomes(client.work.running(), (found) => found?.task === task.id)

        yield* page.goto(`/?view=day&date=${yield* day(0)}&item=${running!.id}`)
        yield* panelOf(page).getByRole("button", { name: "Stop" }).click()
        yield* becomes(client.work.running(), (found) => found === null)
      })
    )

    it.effect("moves a block to a typed time, opens its task, and removes it from its detail", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("Blocked out"), space: space.id } })
        const date = yield* day(61)
        const block = yield* client.work.add({
          payload: { task: task.id, start: at(date, "09:00"), end: at(date, "10:00") }
        })
        const page = yield* Suite.signedInPage
        yield* page.goto(`/?view=day&date=${date}&item=${block.id}`)

        yield* page.getByText("Planned work block").waitFor()
        yield* page.getByRole("button", { name: "Move", exact: true }).click()
        const dialog = page.getByRole("dialog", { name: "Move work block" })
        yield* dialog.getByLabel("Start").fill("13:00")
        yield* dialog.getByLabel("End").fill("14:30")
        yield* dialog.getByRole("button", { name: "Move" }).click()
        yield* becomes(blocksOf(task.id, date), (blocks) => blocks[0]?.start === at(date, "13:00"))

        yield* page.goto(`/?view=day&date=${date}&item=${block.id}`)
        yield* page.getByRole("button", { name: "Open task" }).click()
        yield* taskInPanel(page, task.title)
        yield* panelOf(page).getByText("Planned", { exact: true }).waitFor()
        yield* page.waitForURL((url) => url.searchParams.get("task") === task.id && !url.searchParams.has("item"))

        yield* page.goto(`/?view=day&date=${date}&item=${block.id}`)
        yield* page.getByRole("button", { name: "Remove block" }).click()
        yield* becomes(blocksOf(task.id, date), (blocks) => blocks.length === 0)
      })
    )

    it.effect("moves and removes a finished block from its detail, asking before the removal", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("Worked"), space: space.id } })
        const date = yield* day(-2)
        const block = yield* client.work.add({
          payload: { task: task.id, start: at(date, "09:00"), end: at(date, "10:00") }
        })
        const page = yield* Suite.signedInPage
        yield* page.goto(`/?view=day&date=${date}&item=${block.id}`)

        yield* page.getByText("Finished work block").waitFor()
        yield* page.getByRole("button", { name: "Move", exact: true }).click()
        const dialog = page.getByRole("dialog", { name: "Move work block" })
        yield* dialog.getByLabel("End").fill("11:00")
        yield* dialog.getByRole("button", { name: "Move" }).click()
        yield* becomes(client.work.task({ params: { id: task.id } }), (found) => found.spent === 120)

        yield* page.goto(`/?view=day&date=${date}&item=${block.id}`)
        yield* page.getByRole("button", { name: "Remove block" }).click()
        const confirm = page.getByRole("dialog", { name: "Remove this block?" })
        yield* confirm.getByRole("button", { name: "Keep block" }).click()
        assert.strictEqual((yield* blocksOf(task.id, date)).length, 1)

        yield* page.goto(`/?view=day&date=${date}&item=${block.id}`)
        yield* page.getByRole("button", { name: "Remove block" }).click()
        yield* confirm.getByRole("button", { name: "Remove block" }).click()
        yield* becomes(blocksOf(task.id, date), (blocks) => blocks.length === 0)
      })
    )

    it.effect("confirms a draft block from its detail", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("Drafted"), space: space.id } })
        const date = yield* day(63)
        const block = yield* client.work.add({
          payload: { task: task.id, start: at(date, "09:00"), end: at(date, "10:00"), draft: true }
        })
        const page = yield* Suite.signedInPage
        yield* page.goto(`/?view=day&date=${date}&item=${block.id}`)

        yield* page.getByText("Draft work block").waitFor()
        yield* page.getByRole("button", { name: "Confirm draft" }).click()
        yield* becomes(blocksOf(task.id, date), (blocks) => blocks[0]?.state === "planned")
      })
    )
  })
})
