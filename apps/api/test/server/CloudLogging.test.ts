import { assert, describe, it } from "@effect/vitest"
import * as ConfigProvider from "effect/ConfigProvider"
import * as Effect from "effect/Effect"
import * as References from "effect/References"
import * as TestConsole from "effect/testing/TestConsole"
import * as CloudLogging from "../../src/server/CloudLogging.ts"

const logged = <A, E>(effect: Effect.Effect<A, E>, env: Record<string, string>) =>
  Effect.gen(function* () {
    yield* Effect.exit(effect)
    return yield* TestConsole.logLines
  }).pipe(
    Effect.provide(CloudLogging.layer),
    Effect.provide(ConfigProvider.layer(ConfigProvider.fromEnv({ env }))),
    Effect.provide(TestConsole.layer)
  )

const entries = (lines: ReadonlyArray<unknown>) => lines.map((line) => JSON.parse(String(line)))

describe("CloudLogging", () => {
  it.effect("writes each log as one JSON line whose severity Cloud Logging reads", () =>
    Effect.gen(function* () {
      const lines = yield* logged(
        Effect.logWarning("Reclaim refused", "/api/events", 503).pipe(
          Effect.annotateLogs("http.method", "GET"),
          Effect.withLogSpan("sync")
        ),
        { K_SERVICE: "ras" }
      )
      assert.strictEqual(lines.length, 1)
      const [entry] = entries(lines)
      assert.strictEqual(entry.severity, "WARNING")
      assert.strictEqual(entry.message, "Reclaim refused /api/events 503")
      assert.deepStrictEqual(entry.annotations, { "http.method": "GET" })
      assert.isNumber(entry.spans.sync)
      assert.isString(entry.time)
    })
  )

  it.effect("puts the cause of an error in the message, in the same entry", () =>
    Effect.gen(function* () {
      const lines = yield* logged(Effect.logError("The backup failed.", new Error("bucket gone")), {
        K_SERVICE: "ras"
      })
      const [entry] = entries(lines)
      assert.strictEqual(lines.length, 1)
      assert.strictEqual(entry.severity, "ERROR")
      assert.include(entry.message, "The backup failed.")
      assert.include(entry.message, "bucket gone")
    })
  )

  it.effect("maps every Effect level to a Cloud Logging severity", () =>
    Effect.gen(function* () {
      const lines = yield* logged(
        Effect.all([Effect.logFatal("f"), Effect.logError("e"), Effect.logWarning("w"), Effect.logInfo("i")]).pipe(
          Effect.andThen(Effect.logDebug("d")),
          Effect.provideService(References.MinimumLogLevel, "All")
        ),
        { K_SERVICE: "ras" }
      )
      assert.deepStrictEqual(
        entries(lines).map((entry) => entry.severity),
        ["CRITICAL", "ERROR", "WARNING", "INFO", "DEBUG"]
      )
    })
  )

  it.effect("keeps Effect's own logger outside Cloud Run", () =>
    Effect.gen(function* () {
      const lines = yield* logged(Effect.logInfo("hello"), {})
      assert.isNotEmpty(lines)
      assert.notInclude(String(lines[0]), '"severity"')
    })
  )
})
