import { assert, describe, layer } from "@effect/vitest"
import * as Effect from "effect/Effect"
import * as Global from "@ras/global"
import * as Ras from "../src/Ras.ts"
import * as Suite from "../src/Suite.ts"

describe("the console", () => {
  layer(Suite.layer, { excludeTestServices: true })("in Chromium", (it) => {
    it.effect("shows the sign-in in place of a page, refuses a wrong password and opens the page after", () =>
      Effect.gen(function* () {
        const page = yield* Suite.page
        yield* page.goto("/tasks")

        yield* page.getByLabel("Email").fill(Ras.owner.email)
        yield* page.getByLabel("Password").fill("not-the-password")
        yield* page.getByRole("button", { name: "Sign in" }).click()
        yield* page.getByText("The email or the password is wrong.").waitFor()

        yield* page.getByLabel("Password").fill(Ras.owner.password)
        yield* page.getByRole("button", { name: "Sign in" }).click()
        yield* page.getByRole("heading", { name: "Tasks", level: 1 }).waitFor()
        assert.strictEqual((yield* page.url).pathname, "/tasks")
      })
    )

    it.effect("opens on the calendar and moves between the four pages from the rail, marking the open one", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        yield* page.goto("/")
        const rail = page.getByRole("navigation", { name: "Pages", exact: true })
        const marked = (name: string) =>
          Effect.gen(function* () {
            yield* rail.locator(`[aria-current=page][aria-label=${name}]`).waitFor()
            assert.strictEqual(yield* rail.locator("[aria-current=page]").count, 1)
          })

        yield* page.getByRole("button", { name: "Today" }).waitFor()
        assert.deepStrictEqual(
          yield* Effect.promise(() =>
            rail.raw.getByRole("link").evaluateAll((links) => links.map((link) => link.getAttribute("aria-label")))
          ),
          ["Calendar", "Tasks", "Insights", "Settings"]
        )
        yield* marked("Calendar")

        yield* rail.getByRole("link", { name: "Tasks" }).click()
        yield* page.getByRole("heading", { name: "Tasks", level: 1 }).waitFor()
        yield* marked("Tasks")

        yield* rail.getByRole("link", { name: "Insights" }).click()
        yield* page.waitForURL((url) => url.pathname === "/insights")
        yield* marked("Insights")

        yield* rail.getByRole("link", { name: "Settings" }).click()
        yield* page.getByText("MCP clients").waitFor()
        yield* marked("Settings")
        const parts = page.getByRole("navigation", { name: "Settings pages" })
        yield* parts.getByRole("link", { name: "Calendars" }).click()
        yield* page.getByText("On the calendar screen").first().waitFor()
        assert.strictEqual((yield* page.url).pathname, "/settings/calendars")
        yield* parts.getByRole("link", { name: "Connections" }).click()
        yield* page.getByText("Sample data").first().waitFor()
        assert.strictEqual((yield* page.url).pathname, "/settings/connections")
        yield* parts.getByRole("link", { name: "General" }).click()
        yield* page.getByText("MCP clients").waitFor()
        assert.strictEqual((yield* page.url).pathname, "/settings")
        yield* marked("Settings")
      })
    )

    it.effect("sends the calendar's old address to / and the board's and the projects' to /tasks", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        yield* page.goto("/calendar?view=day&date=2031-03-14")
        yield* page.waitForURL((url) => url.pathname === "/")
        const url = yield* page.url
        assert.strictEqual(url.searchParams.get("view"), "day")
        assert.strictEqual(url.searchParams.get("date"), "2031-03-14")

        yield* Effect.forEach(["/board", "/projects", `/projects/${crypto.randomUUID()}`], (path) =>
          Effect.gen(function* () {
            yield* page.goto(path)
            yield* page.getByRole("heading", { name: "Tasks", level: 1 }).waitFor()
            assert.strictEqual((yield* page.url).pathname, "/tasks")
          })
        )
      })
    )

    it.effect("creates a task from the new-task dialog and lists it in Tasks", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        const title = Suite.unique("Buy a new keyboard")
        yield* page.goto("/tasks")

        yield* page.getByRole("button", { name: "New task" }).click()
        const dialog = page.getByRole("dialog")
        yield* dialog.getByLabel("Task").fill(title)
        yield* dialog.getByRole("button", { name: "Create task" }).click()
        yield* page.getByText(`${title} is added.`).waitFor()
        yield* page.getByRole("main").getByText(title).first().waitFor()

        const client = yield* Suite.client(yield* Suite.sessionCookie)
        const tasks = yield* client.work.tasks({ query: {} })
        assert.deepStrictEqual(
          tasks.filter((task) => task.title === title).map((task) => task.status),
          ["todo"]
        )
      })
    )

    it.effect("adds an agent in the settings", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        const slug = Global.AgentSlug.make(`console-${crypto.randomUUID().slice(0, 8)}`)
        yield* page.goto("/settings")

        yield* page.getByLabel("slug").fill(slug)
        yield* page.getByLabel("Name", { exact: true }).last().fill("Console agent")
        yield* page.getByRole("button", { name: "Add agent" }).click()
        yield* page.getByText(slug).waitFor()

        const client = yield* Suite.client(yield* Suite.sessionCookie)
        const agents = yield* client.global.agents()
        assert.isTrue(agents.some((agent) => agent.slug === slug && agent.name === "Console agent"))
      })
    )

    it.effect("shows today's sample events in the calendar at /", () =>
      Effect.gen(function* () {
        const page = yield* Suite.signedInPage
        yield* page.goto("/")
        yield* page.getByText("Standup").first().waitFor()
        yield* page.getByText("Lunch").first().waitFor()
      })
    )
  })
})
