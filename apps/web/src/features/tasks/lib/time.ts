import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"

type Block = Api.BlockEncoded

/** Every block a task has ever had or has planned. */
export const span = { from: "2000-01-01T00:00", to: "2100-01-01T00:00" }

const length = (block: Block, now: string) => Math.max(0, Prague.minutesBetween(block.start, block.end ?? now))

const isPlanned = (block: Block) => block.state === "planned" || block.state === "draft"

/** The minutes worked in a task's blocks, the running one up to `now`. */
export const spent = (blocks: ReadonlyArray<Block>, now: string) =>
  blocks
    .filter((block) => block.state === "done" || block.state === "running")
    .reduce((sum, block) => sum + length(block, now), 0)

/** The minutes of a task's blocks still to come in the calendar, drafts included. */
export const planned = (blocks: ReadonlyArray<Block>, now: string) =>
  blocks.filter(isPlanned).reduce((sum, block) => sum + length(block, now), 0)

/** The estimate not yet covered by time spent or planned; `undefined` for a task without an estimate. */
export const remaining = (estimate: number | null, blocks: ReadonlyArray<Block>, now: string) =>
  estimate === null ? undefined : Math.max(0, estimate - spent(blocks, now) - planned(blocks, now))

/** The block running on the task, or else its earliest planned one. */
export const nextBlock = (blocks: ReadonlyArray<Block>): Block | undefined =>
  blocks.find((block) => block.state === "running") ??
  blocks.filter(isPlanned).toSorted((a, b) => a.start.localeCompare(b.start))[0]
