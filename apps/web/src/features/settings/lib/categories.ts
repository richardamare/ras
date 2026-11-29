/** The parts Settings is split into, in the order its list shows them; the overview opens first. */
export const categories = ["overview", "calendars", "spaces", "connections", "agents", "clients"] as const
export type Category = (typeof categories)[number]

export const isCategory = (value: string): value is Category => (categories as ReadonlyArray<string>).includes(value)

/** The category a `/settings/{-$category}` address opens; the overview has no segment of its own. */
export const fromSegment = (segment: string | undefined): Category =>
  segment !== undefined && isCategory(segment) ? segment : "overview"

export const toSegment = (category: Category): string | undefined => (category === "overview" ? undefined : category)

/** Calendars and Spaces change how the week is drawn, so the week is shown beside them. */
export const drawsTheWeek = (category: Category) => category === "calendars" || category === "spaces"
