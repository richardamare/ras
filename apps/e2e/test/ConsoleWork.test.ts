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

const today = Effect.map(DateTime.now, Time.pragueDateOf)

/** A space of the test's own whose blocks go to the writable Personal calendar. */
const workSpace = Effect.gen(function* () {
  const client = yield* Suite.owner
  const space = yield* client.work.addSpace({ payload: { name: Suite.unique("Space"), color: "#cc3366" } })
  return yield* client.work.changeSpace({
    params: { id: space.id },
    payload: { calendar: Calendar.CalendarId.make(101) }
  })
})

/** Picks `option` in the select labelled `label` within `scope`. */
const choose = (page: Browser.Page, scope: Browser.Locator, label: string, option: string) =>
  Effect.andThen(
    scope.getByRole("combobox", { name: label }).click(),
    page.getByRole("option", { name: option, exact: true }).click()
  )

/** Polls `read` until what it answers holds what `done` looks for. */
const becomes = <A, E, R>(read: Effect.Effect<A, E, R>, done: (found: A) => boolean) =>
  Effect.repeat(read, { until: done, schedule: Schedule.spaced(Duration.millis(100)), times: 50 })

describe("the console's work pages", () => {
  layer(Suite.layer, { excludeTestServices: true })("in Chromium", (it) => {
    it.effect("opens a task from the tasks table, changes its status and assignee, and comments on it", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("Opened"), body: "The brief." } })
        const agent = yield* client.global.addAgent({
          payload: { slug: Global.AgentSlug.make(`dialog-${crypto.randomUUID().slice(0, 8)}`), name: "Dialog agent" }
        })
        const page = yield* Suite.signedInPage
        yield* page.goto(`/tasks?q=${encodeURIComponent(task.title)}`)
        yield* page
          .getByRole("main")
          .getByRole("row", { name: new RegExp(task.title) })
          .click()

        const dialog = page.getByRole("dialog", { name: task.title })
        yield* dialog.getByText("The brief.").waitFor()
        assert.strictEqual((yield* page.url).searchParams.get("task"), task.id)

        yield* choose(page, dialog, "Status", "Review")
        yield* page.getByText("Say what to check.").waitFor()
        yield* dialog.getByLabel("Comment").fill("Check the totals.")
        yield* choose(page, dialog, "Status", "Review")
        const reviewed = yield* becomes(
          client.work.task({ params: { id: task.id } }),
          (found) => found.status === "review"
        )
        assert.deepStrictEqual(
          reviewed.comments.map((comment) => comment.text),
          ["Check the totals."]
        )

        yield* choose(page, dialog, "Assignee", "Dialog agent")
        yield* becomes(client.work.task({ params: { id: task.id } }), (found) => found.assignee === agent.slug)

        // The dialog empties the comment box once a change saves, so the comment is typed after the dialog shows it.
        yield* dialog.getByRole("combobox", { name: "Assignee" }).getByText("Dialog agent").waitFor()
        yield* dialog.getByLabel("Comment").fill("Looks right.")
        yield* dialog.getByRole("button", { name: "Add comment" }).click()
        yield* dialog.getByText("Looks right.").waitFor()
        yield* dialog.getByText("2 comments").waitFor()
      })
    )

    it.effect("finds a task in the tasks table, shows done ones under All, and opens one from its URL", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const open = yield* client.work.addTask({ payload: { title: Suite.unique("Searchable") } })
        const done = yield* client.work.addTask({ payload: { title: Suite.unique("Finished") } })
        yield* client.work.changeTask({ params: { id: done.id }, payload: { status: "done" } })
        const page = yield* Suite.signedInPage
        yield* page.goto("/tasks")
        const main = page.getByRole("main")

        yield* main.getByLabel("Search tasks").fill(open.title)
        yield* main.getByRole("row", { name: new RegExp(open.title) }).waitFor()
        assert.strictEqual(yield* main.getByRole("row").count, 2)

        yield* main.getByLabel("Search tasks").fill(done.title)
        yield* main.getByText("No task matches.").waitFor()
        yield* choose(page, main, "Status", "All")
        yield* main.getByRole("row", { name: new RegExp(done.title) }).click()
        yield* page.getByRole("dialog", { name: done.title }).waitFor()

        yield* page.goto(`/tasks?task=${open.id}`)
        yield* page.getByRole("dialog", { name: open.title }).waitFor()
      })
    )

    it.effect("ticks a task done in the tasks table, takes a slip back with Undo, and reopens a done task", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const batch = Suite.unique("Tick")
        const slip = yield* client.work.addTask({ payload: { title: `${batch} slip` } })
        const finished = yield* client.work.addTask({ payload: { title: `${batch} finished` } })
        const page = yield* Suite.signedInPage
        yield* page.goto(`/tasks?q=${encodeURIComponent(batch)}`)
        const main = page.getByRole("main")

        yield* main.getByRole("checkbox", { name: `Mark done: ${slip.title}` }).click()
        yield* page.getByText(`${slip.title} is done.`).waitFor()
        yield* page.getByRole("button", { name: "Undo" }).click()
        yield* main.getByRole("checkbox", { name: `Mark done: ${slip.title}` }).waitFor()
        yield* Effect.sleep(Duration.millis(4500))
        assert.strictEqual((yield* client.work.task({ params: { id: slip.id } })).status, "todo")

        yield* main.getByRole("checkbox", { name: `Mark done: ${finished.title}` }).click()
        yield* Effect.repeat(client.work.task({ params: { id: finished.id } }), {
          until: (found) => found.status === "done",
          schedule: Schedule.spaced(Duration.millis(200)),
          times: 50
        })
        yield* main.getByRole("row", { name: new RegExp(finished.title) }).waitFor({ state: "detached" })

        yield* choose(page, main, "Status", "All")
        yield* main.getByRole("checkbox", { name: `Reopen: ${finished.title}` }).click()
        yield* becomes(client.work.task({ params: { id: finished.id } }), (found) => found.status === "todo")
      })
    )

    it.effect("keeps a long task title to one line in the tasks table and shows it whole on hover", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const batch = Suite.unique("Width")
        const long = yield* client.work.addTask({
          payload: { title: `${batch} ${"a very long title that keeps going ".repeat(8)}end` }
        })
        const short = yield* client.work.addTask({ payload: { title: `${batch} short` } })
        const page = yield* Suite.signedInPage
        yield* page.goto(`/tasks?q=${encodeURIComponent(batch)}`)
        const main = page.getByRole("main")

        const title = main.getByText(long.title, { exact: true })
        const box = yield* Effect.promise(() => title.raw.boundingBox())
        assert.isAtMost(box!.width, 320)
        assert.isBelow(box!.height, 30)

        yield* title.hover()
        yield* page.getByRole("tooltip", { name: long.title }).waitFor()
        yield* Effect.promise(() => page.raw.mouse.move(0, 0, { steps: 10 }))
        yield* page.getByRole("tooltip").waitFor({ state: "detached" })

        yield* main.getByText(short.title, { exact: true }).hover()
        yield* Effect.sleep(Duration.millis(600))
        assert.strictEqual(yield* page.getByRole("tooltip").count, 0)
      })
    )

    it.effect("wraps a long unbroken address in a task's brief and comments inside its dialog", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const address = `https://notes.example.com/shared/${"6WlsLGHaRtjNoz82oM1ewMXIYRyBv".repeat(4)}`
        const task = yield* client.work.addTask({
          payload: { title: Suite.unique("Wrapped"), body: `Notes: ${address}` }
        })
        yield* client.work.comment({ params: { id: task.id }, payload: { text: `See ${address}` } })
        const page = yield* Suite.signedInPage
        yield* page.goto(`/tasks?task=${task.id}`)
        const dialog = page.getByRole("dialog", { name: task.title })
        yield* dialog.getByText(`See ${address}`).waitFor()

        const overflow = yield* Effect.promise(() =>
          dialog.raw.evaluate((content) => {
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

    it.effect("edits a task's title, brief, project, priority, deadline, estimate and links in its dialog", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const project = yield* client.work.addProject({ payload: { name: Suite.unique("Home"), space: space.id } })
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("Draft"), body: "Old brief." } })
        const read = client.work.task({ params: { id: task.id } })
        const page = yield* Suite.signedInPage
        yield* page.goto(`/tasks?task=${task.id}`)
        const dialog = page.getByRole("dialog")
        yield* dialog.getByText("Old brief.").waitFor()

        const title = Suite.unique("Renamed")
        yield* dialog.getByRole("button", { name: "Edit title and brief" }).click()
        yield* dialog.getByLabel("Task", { exact: true }).fill(title)
        yield* dialog.getByLabel("Brief", { exact: true }).fill("New brief.")
        yield* dialog.getByRole("button", { name: "Save" }).click()
        yield* becomes(read, (found) => found.title === title && found.body === "New brief.")
        yield* page.getByRole("dialog", { name: title }).getByText("New brief.").waitFor()

        yield* choose(page, dialog, "Project", project.name)
        yield* becomes(read, (found) => found.project === project.id)
        yield* choose(page, dialog, "Priority", "Urgent")
        yield* becomes(read, (found) => found.priority === "urgent")

        yield* dialog.getByLabel("Deadline").fill("2031-03-14")
        yield* becomes(read, (found) => found.deadline === "2031-03-14")

        yield* dialog.getByLabel("Estimate").fill("1:30")
        yield* dialog.getByLabel("Estimate").blur
        yield* becomes(read, (found) => found.estimate === 90)

        const issue = "https://github.com/acme/app/issues/7"
        yield* dialog.getByLabel("GitHub issue or pull request").fill(issue)
        yield* dialog.getByRole("button", { name: "Attach" }).click()
        yield* becomes(read, (found) => found.links.includes(issue))
        yield* dialog.getByRole("button", { name: `Detach ${issue}` }).click()
        yield* becomes(read, (found) => found.links.length === 0)
      })
    )

    it.effect("deletes a task from its dialog, and moves one with work done on it to Done instead", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const project = yield* client.work.addProject({ payload: { name: Suite.unique("Bin"), space: space.id } })
        const idle = yield* client.work.addTask({ payload: { title: Suite.unique("Idle"), project: project.id } })
        const worked = yield* client.work.addTask({ payload: { title: Suite.unique("Worked"), project: project.id } })
        const day = Time.addDays(yield* today, -22)
        yield* client.work.add({
          payload: {
            task: worked.id,
            start: Time.PragueLocal.make(`${day}T06:00`),
            end: Time.PragueLocal.make(`${day}T06:30`)
          }
        })
        const page = yield* Suite.signedInPage

        const remove = (task: typeof idle) =>
          Effect.gen(function* () {
            yield* page.goto(`/tasks?task=${task.id}`)
            yield* page.getByRole("dialog", { name: task.title }).getByRole("button", { name: "Delete task" }).click()
            yield* page
              .getByRole("dialog", { name: `Delete “${task.title}”?` })
              .getByRole("button", { name: "Delete" })
              .click()
            yield* page.getByRole("dialog", { name: task.title }).waitFor({ state: "detached" })
          })

        yield* remove(idle)
        yield* page.getByText(`${idle.title} is deleted.`).waitFor()
        yield* becomes(client.work.tasks({ query: {} }), (tasks) => !tasks.some((one) => one.id === idle.id))

        yield* remove(worked)
        yield* page.getByText(`${worked.title} has work on it, so it moved to Done.`).waitFor()
        yield* becomes(client.work.task({ params: { id: worked.id } }), (found) => found.status === "done")
      })
    )

    it.effect("starts and stops work and adds blocks on a task from the tasks table's menu and from its dialog", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("Clocked"), space: space.id } })
        const page = yield* Suite.signedInPage
        yield* page.goto(`/tasks?q=${encodeURIComponent(task.title)}`)
        const menu = (item: string) =>
          Effect.andThen(
            page
              .getByRole("main")
              .getByRole("button", { name: `Actions: ${task.title}` })
              .click(),
            page.getByRole("menuitem", { name: item, exact: true }).click()
          )

        yield* menu("Start")
        yield* becomes(client.work.running(), (block) => block?.task === task.id)
        yield* menu("Stop")
        yield* becomes(client.work.running(), (block) => block === null)

        const addBlock = (date: string, from: string, to: string, length: string) =>
          Effect.gen(function* () {
            yield* menu("Add block")
            const dialog = page.getByRole("dialog", { name: `Add a block to “${task.title}”` })
            yield* dialog.getByLabel("Date").fill(date)
            yield* dialog.getByLabel("From").fill(from)
            yield* dialog.getByLabel("To").fill(to)
            yield* dialog.getByText(`${length} of work`).waitFor()
            yield* dialog.getByRole("button", { name: "Add block" }).click()
            yield* dialog.waitFor({ state: "detached" })
          })
        const ahead = Time.addDays(yield* today, 45)
        yield* addBlock(ahead, "10:00", "10:45", "0:45")
        const planned = yield* client.work.blocks({
          query: { from: Time.PragueLocal.make(`${ahead}T00:00`), to: Time.PragueLocal.make(`${ahead}T23:59`) }
        })
        assert.deepStrictEqual(
          planned
            .filter((block) => block.task === task.id)
            .map((block): Array<string | null> => [block.start, block.end, block.state]),
          [[`${ahead}T10:00`, `${ahead}T10:45`, "planned"]]
        )
        yield* addBlock(Time.addDays(yield* today, -21), "08:00", "09:30", "1:30")
        yield* becomes(client.work.task({ params: { id: task.id } }), (found) => found.spent >= 90)

        yield* page.goto(`/tasks?task=${task.id}`)
        const dialog = page.getByRole("dialog", { name: task.title })
        yield* dialog.getByRole("button", { name: "Start" }).click()
        yield* becomes(client.work.running(), (block) => block?.task === task.id)
        yield* dialog.getByRole("button", { name: "Stop" }).click()
        yield* becomes(client.work.running(), (block) => block === null)
      })
    )

    it.effect("lists a task's work blocks in its dialog, changes a finished block's time and removes it", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("Logged"), space: space.id } })
        const past = Time.addDays(yield* today, -3)
        const ahead = Time.addDays(yield* today, 40)
        const at = (date: string, clock: string) => Time.PragueLocal.make(`${date}T${clock}`)
        yield* client.work.add({ payload: { task: task.id, start: at(past, "08:00"), end: at(past, "09:00") } })
        yield* client.work.add({ payload: { task: task.id, start: at(ahead, "10:00"), end: at(ahead, "10:30") } })
        const page = yield* Suite.signedInPage
        yield* page.goto(`/tasks?task=${task.id}`)
        const dialog = page.getByRole("dialog", { name: task.title })
        const row = (text: string) => dialog.getByRole("listitem").filter({ hasText: text })

        yield* row("10:00–10:30").getByText("Planned").waitFor()
        yield* row("08:00–09:00").getByText("Done").waitFor()
        yield* row("08:00–09:00").getByRole("button", { name: "Change time" }).click()
        const move = page.getByRole("dialog", { name: "Move work block" })
        yield* move.getByLabel("End").fill("10:15")
        yield* move.getByRole("button", { name: "Move" }).click()
        yield* becomes(client.work.task({ params: { id: task.id } }), (found) => found.spent === 135)
        yield* row("08:00–10:15").getByText("2:15").waitFor()

        yield* row("08:00–10:15").getByRole("button", { name: "Remove block" }).click()
        const confirm = page.getByRole("dialog", { name: "Remove this block?" })
        yield* confirm.getByRole("button", { name: "Remove block" }).click()
        yield* becomes(client.work.task({ params: { id: task.id } }), (found) => found.spent === 0)
        const left = yield* client.work.taskBlocks({ params: { id: task.id } })
        assert.deepStrictEqual(
          left.map((block) => block.start),
          [at(ahead, "10:00")]
        )
      })
    )

    it.effect("shows the running block in every page's header and stops it there", () =>
      Effect.gen(function* () {
        const client = yield* Suite.owner
        const space = yield* workSpace
        const task = yield* client.work.addTask({ payload: { title: Suite.unique("On the clock"), space: space.id } })
        yield* client.work.start({ payload: { task: task.id } })
        const page = yield* Suite.signedInPage
        const running = page.getByRole("banner").getByRole("status", { name: "Running work block" })

        yield* Effect.forEach(["/", "/tasks", "/insights", "/settings"], (path) =>
          Effect.gen(function* () {
            yield* page.goto(path)
            yield* running.getByText(task.title).waitFor()
            yield* running.getByText(/^\d+:\d{2}$/).waitFor()
          })
        )

        yield* running.getByRole("button", { name: "Stop" }).click()
        yield* page.getByRole("banner").getByText("Nothing running").waitFor()
        assert.isNull(yield* client.work.running())

        const blocks = yield* client.work.blocks({
          query: {
            from: Time.PragueLocal.make(`${yield* today}T00:00`),
            to: Time.PragueLocal.make(`${yield* today}T23:59`)
          }
        })
        // A stopped block lasts a minute at least; removing it frees that minute for the other tests' timers.
        yield* Effect.forEach(
          blocks.filter((block) => block.task === task.id),
          (block) => client.work.remove({ params: { id: block.id } })
        )
      })
    )
  })
})
