import * as BunRuntime from "@effect/platform-bun/BunRuntime"
import * as Cause from "effect/Cause"
import * as Config from "effect/Config"
import * as Effect from "effect/Effect"
import * as Formatter from "effect/Formatter"
import * as Layer from "effect/Layer"
import * as Logger from "effect/Logger"
import * as Option from "effect/Option"
import * as Runtime from "effect/Runtime"

const severities: Readonly<Record<string, string>> = {
  FATAL: "CRITICAL",
  ERROR: "ERROR",
  WARN: "WARNING",
  INFO: "INFO",
  DEBUG: "DEBUG",
  TRACE: "DEBUG"
}

const text = (part: unknown) =>
  typeof part === "string" ? part : Cause.isCause(part) ? Cause.pretty(part) : Formatter.format(part)

/**
 * One JSON line per log, in the shape Cloud Logging parses from a container's stdout: `severity` sets the entry's
 * level, and a multi-line cause stays inside `message`, so it is one entry.
 */
const cloudLogger = Logger.withConsoleLog(
  Logger.make((options) => {
    const log = Logger.formatStructured.log(options)
    const parts = Array.isArray(options.message) ? options.message : [options.message]
    return JSON.stringify({
      severity: severities[log.level] ?? "DEFAULT",
      message: [...parts.map(text), ...(log.cause === undefined ? [] : [log.cause])].join(" "),
      time: log.timestamp,
      annotations: log.annotations,
      spans: log.spans
    })
  })
)

/** The Cloud Logging logger where Cloud Run sets `K_SERVICE`, and Effect's own logger everywhere else. */
export const layer = Layer.unwrap(
  Effect.map(Effect.orDie(Config.option(Config.String("K_SERVICE"))), (service) =>
    Option.isSome(service) ? Logger.layer([cloudLogger]) : Layer.empty
  )
)

/**
 * Runs the process with this logger. `BunRuntime.runMain` reports a failure after the provided layers are gone, so
 * the program reports its own failure, inside the logger, as `runMain` would.
 */
export const runMain = <A, E>(program: Effect.Effect<A, E>) =>
  BunRuntime.runMain(
    program.pipe(
      Effect.tapCause((cause) =>
        Cause.hasInterruptsOnly(cause) || !Runtime.getErrorReported(Cause.squash(cause))
          ? Effect.void
          : Effect.logError(cause)
      ),
      Effect.provide(layer)
    ),
    { disableErrorReporting: true }
  )
