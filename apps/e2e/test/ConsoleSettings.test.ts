import { assert, describe, layer } from "@effect/vitest"
import * as DateTime from "effect/DateTime"
import * as Duration from "effect/Duration"
import * as Effect from "effect/Effect"
import * as Schedule from "effect/Schedule"
import * as Calendar from "@ras/calendar"
import * as Global from "@ras/global"
import * as Time from "@ras/kernel/Time"
import type * as Browser from "../src/Browser.ts"
import * as Suite from "../src/Suite.ts"

const personal = Calendar.CalendarId.make(101)
const workCopy = Calendar.CalendarId.make(102)

const today = Effect.map(DateTime.now, Time.pragueDateOf)
const at = (date: Time.PragueDate, clock: string) => Time.PragueLocal.make(`${date}T${clock}`)

/** Polls `read` until what it answers holds what `done` looks for. */
const becomes = <A, E, R>(read: Effect.Effect<A, E, R>, done: (found: A) => boolean) =>
  Effect.repeat(read, { until: done, schedule: Schedule.spaced(Duration.millis(100)), times: 50 })

/** The settings row that holds `content`. */
const row = (page: Browser.Page, content: Browser.Locator) => page.getByRole("listitem").filter({ has: content })

const categories = (page: Browser.Page) => page.getByRole("navigation", { name: "Settings categories" })

/** The entry of a category in the list beside the open one. */
const entry = (page: Browser.Page, title: string) => categories(page).getByRole("link").filter({ hasText: title })

const week = (page: Browser.Page) => page.getByRole("region", { name: "This week as these settings draw it" })

/** The row of the space whose name input holds `name`, once the page shows it. */
const spaceRow = (page: Browser.Page, name: string) =>
  Effect.gen(function* () {
    const rows = row(page, page.locator('input[aria-label="Name"]'))
    const index = (yield* rows.locator('input[aria-label="Name"]').inputValues).indexOf(name)
    if (index < 0) return yield* Effect.fail(new Error(`no space is named ${name}`))
    const found = rows.nth(index)
    return { input: found.getByLabel("Name", { exact: true }), row: found }
  }).pipe(Effect.retry({ schedule: Schedule.spaced(Duration.millis(100)), times: 50 }), Effect.orDie)

/** The `--block-color` a block on the week beside the settings is drawn in. */
const blockColor = (page: Browser.Page, block: string) =>
  Effect.promise(() =>
    week(page)
      .raw.locator(`[data-item="${block}"]`)
      .evaluate((element) => (element as HTMLElement).style.getPropertyValue("--block-color"))
  )

describe("the console's settings", () => {
  layer(Suite.layer, { excludeTestServices: true })("in Chromium", (it) => {
    it.effect("opens on the overview, with each category and its one-line state, and no week beside it", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        yield* page.goto("/settings")

        yield* page.getByRole("heading", { name: "Overview", level: 2 }).waitFor()
        const links = categories(page).getByRole("link")
        assert.deepStrictEqual(
          yield* Effect.promise(() =>
            links.raw.evaluateAll((found) => found.map((link) => link.querySelector("span span")?.textContent))
          ),
          ["Overview", "Calendars", "Spaces", "Connections", "Agents", "MCP clients"]
        )
        yield* entry(page, "Overview").getByText("All good", { exact: true }).waitFor()
        yield* entry(page, "Calendars").getByText("4 synced · 0 off the calendar", { exact: true }).waitFor()
        yield* entry(page, "Connections").getByText("Sample data", { exact: true }).waitFor()
        assert.strictEqual(yield* week(page).count, 0)
      })
    )

    it.effect("opens /settings/calendars and /settings/connections on that category", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        yield* page.goto("/settings/calendars")
        yield* page.getByRole("heading", { name: "Calendars", level: 2 }).waitFor()
        yield* categories(page).locator('[aria-current="page"]').filter({ hasText: "Calendars" }).waitFor()
        yield* week(page).waitFor()

        yield* page.goto("/settings/connections")
        yield* page.getByRole("heading", { name: "Connections", level: 2 }).waitFor()
        yield* categories(page).locator('[aria-current="page"]').filter({ hasText: "Connections" }).waitFor()
        assert.strictEqual(yield* week(page).count, 0)

        yield* entry(page, "Overview").click()
        yield* page.waitForURL((url) => url.pathname === "/settings")
      })
    )

    it.effect("shows Connections, Agents and MCP clients with no week beside them", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        yield* Effect.forEach(
          [
            ["connections", "Connections"],
            ["agents", "Agents"],
            ["clients", "MCP clients"]
          ] as const,
          ([path, title]) =>
            Effect.gen(function* () {
              yield* page.goto(`/settings/${path}`)
              yield* page.getByRole("heading", { name: title, level: 2 }).waitFor()
              assert.strictEqual(yield* week(page).count, 0)
            })
        )
      })
    )

    it.effect("puts a failing connection first on the overview, marks Connections red and checks it again", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        let release = () => {}
        const checked = new Promise<void>((resolve) => {
          release = resolve
        })
        // The sample connections never fail, so the page is told Outlook does, and its check waits for the test.
        yield* Effect.promise(() =>
          page.raw.route("**/global/connections", async (route) => {
            const response = await route.fetch()
            const connections: Array<{ kind: string }> = await response.json()
            await route.fulfill({
              response,
              json: connections.map((connection) =>
                connection.kind === "outlook"
                  ? { kind: "outlook", state: "failing", detail: "The Outlook token expired." }
                  : connection
              )
            })
          })
        )
        yield* Effect.promise(() =>
          page.raw.route("**/global/connections/outlook/check", async (route) => {
            await checked
            await route.fulfill({ json: { kind: "outlook", state: "connected", detail: "owner@example.com" } })
          })
        )
        yield* page.goto("/settings")

        const failing = page.getByRole("list", { name: "Failing connections" })
        yield* failing.getByText("The Outlook token expired.").waitFor()
        yield* failing.getByRole("button", { name: "Connect again" }).waitFor()
        yield* entry(page, "Connections").locator('span.text-destructive:text-is("1 failing")').waitFor()

        yield* entry(page, "Connections").click()
        const outlook = row(page, page.getByText("Outlook", { exact: true }))
        yield* outlook.getByRole("button", { name: "Check" }).click()
        yield* outlook.locator('[data-slot="spinner"]').waitFor()
        release()
        yield* outlook.getByText("Connected", { exact: true }).waitFor()
        yield* outlook.locator('[data-slot="spinner"]').waitFor({ state: "detached" })
        yield* entry(page, "Connections").getByText("1 of 5 connected", { exact: true }).waitFor()
      })
    )

    it.effect("takes a calendar off the week beside Calendars and off the calendar, and stops syncing one", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const date = yield* today
        const events = yield* client.calendar.events({ query: { from: at(date, "00:00"), to: at(date, "23:59") } })
        const titled = (title: string) => events.filter((event) => event.title === title)
        const event = events.find(
          (one) => !one.allDay && one.calendar === personal && titled(one.title).length === 1 && one.block === null
        )
        assert.isDefined(event, "the sample has a timed event of its own in Personal today")
        const page = yield* Suite.signedInPage
        yield* page.goto("/settings/calendars")

        yield* week(page).locator(`[data-item="${event!.id}"]`).waitFor()
        const personalRow = row(page, page.getByText("Personal", { exact: true }))
        yield* personalRow.getByRole("checkbox", { name: "On the calendar" }).click()
        yield* personalRow.getByRole("checkbox", { name: "On the calendar", checked: false }).waitFor()
        yield* week(page).locator(`[data-item="${event!.id}"]`).waitFor({ state: "detached" })
        yield* entry(page, "Calendars").getByText("4 synced · 1 off the calendar", { exact: true }).waitFor()

        const copyRow = row(page, page.getByText("Work (copy)", { exact: true }))
        yield* copyRow.getByRole("checkbox", { name: "Synced" }).click()
        yield* becomes(client.calendar.calendars({ query: { includeDisabled: "true" } }), (calendars) =>
          calendars.some((calendar) => calendar.id === workCopy && !calendar.enabled)
        )
        yield* copyRow.getByRole("checkbox", { name: "On the calendar", disabled: true }).waitFor()
        yield* copyRow.getByRole("checkbox", { name: "Synced" }).click()
        yield* becomes(client.calendar.calendars({ query: {} }), (calendars) =>
          calendars.some((calendar) => calendar.id === workCopy)
        )

        yield* page.goto("/")
        yield* page.getByRole("button", { name: /Calendars 3\/4/ }).waitFor()
        assert.strictEqual(yield* page.locator(`[data-item="${event!.id}"]`).count, 0)
      })
    )

    it.effect("draws a space's work blocks in the colour of the calendar the space sends them to", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const added = yield* client.work.addSpace({ payload: { name: Suite.unique("Blocks"), color: "#33aa66" } })
        const space = yield* client.work.changeSpace({ params: { id: added.id }, payload: { calendar: personal } })
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("Preview"), space: space.id } })
        const date = yield* today
        const block = yield* client.work.add({
          payload: { task: task.id, start: at(date, "06:00"), end: at(date, "07:00") }
        })
        const calendars = yield* client.calendar.calendars({ query: {} })
        const colorOf = (name: string) => calendars.find((calendar) => calendar.name === name)!.color

        const page = yield* Suite.signedInPage
        yield* page.goto("/settings/spaces")
        yield* week(page).locator(`[data-item="${block.id}"]`).waitFor()
        assert.strictEqual(yield* blockColor(page, block.id), colorOf("Personal"))

        const { row: shown } = yield* spaceRow(page, space.name)
        yield* shown.getByRole("combobox", { name: "Calendar for work blocks" }).click()
        yield* page.getByRole("option", { name: "Family" }).click()
        yield* becomes(blockColor(page, block.id), (color) => color === colorOf("Family"))
      })
    )

    it.effect("adds a space, renames it, gives it a calendar, makes it the default and archives another", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const original = (yield* client.work.spaces()).find((space) => space.default)!
        const name = Suite.unique("Clients")
        const page = yield* Suite.signedInPage
        yield* page.goto("/settings/spaces")

        yield* page.getByLabel("New space").fill(name)
        yield* page.getByRole("button", { name: "Add space" }).click()
        const added = yield* becomes(client.work.spaces(), (spaces) => spaces.some((space) => space.name === name))
        const space = added.find((found) => found.name === name)!

        const renamed = Suite.unique("Renamed")
        const { input } = yield* spaceRow(page, name)
        yield* input.fill(renamed)
        yield* input.blur
        yield* becomes(client.work.spaces(), (spaces) =>
          spaces.some((found) => found.id === space.id && found.name === renamed)
        )

        const { row: shown } = yield* spaceRow(page, renamed)
        yield* shown.getByRole("combobox", { name: "Calendar for work blocks" }).click()
        yield* page.getByRole("option", { name: "Personal" }).click()
        yield* becomes(client.work.spaces(), (spaces) =>
          spaces.some((found) => found.id === space.id && found.calendar === personal)
        )

        yield* shown.getByRole("button", { name: "Make default" }).click()
        yield* becomes(client.work.spaces(), (spaces) => spaces.some((found) => found.id === space.id && found.default))
        yield* client.work.changeSpace({ params: { id: original.id }, payload: { default: true } })

        yield* page.reload
        const { row: reloaded } = yield* spaceRow(page, renamed)
        yield* reloaded.getByRole("button", { name: "Archive" }).click()
        yield* becomes(client.work.spaces(), (spaces) =>
          spaces.some((found) => found.id === space.id && found.archived)
        )
        yield* reloaded.getByText("Archived").waitFor()
      })
    )

    it.effect("archives an agent", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const agent = yield* client.global.addAgent({
          payload: {
            slug: Global.AgentSlug.make(`settings-${crypto.randomUUID().slice(0, 8)}`),
            name: "Settings agent"
          }
        })
        const page = yield* Suite.signedInPage
        yield* page.goto("/settings/agents")

        yield* row(page, page.getByText(agent.slug, { exact: true }))
          .getByRole("button", { name: "Archive" })
          .click()
        yield* becomes(client.global.agents(), (agents) =>
          agents.some((found) => found.slug === agent.slug && found.archived)
        )
      })
    )

    it.effect("shows every outside system as sample data", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        yield* page.goto("/settings/connections")
        yield* page.getByText("iCloud Mail").waitFor()
        const connections = page.getByRole("list", { name: "Connections" })
        assert.strictEqual(yield* connections.getByText("Sample data", { exact: true }).count, 5)
      })
    )

    it.effect("switches to the dark theme and signs out from the foot of the rail", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        yield* page.goto("/")
        yield* page
          .getByRole("navigation", { name: "Pages", exact: true })
          .getByRole("button", { name: "Theme" })
          .click()
        yield* page.getByRole("menuitemradio", { name: "Dark" }).click()
        yield* page.locator("html.dark").waitFor({ state: "attached" })

        yield* page
          .getByRole("navigation", { name: "Pages", exact: true })
          .getByRole("button", { name: "Account menu" })
          .click()
        yield* page.getByRole("menuitem", { name: "Sign out" }).click()
        yield* page.getByRole("button", { name: "Sign in" }).waitFor()
      })
    )
  })
})
