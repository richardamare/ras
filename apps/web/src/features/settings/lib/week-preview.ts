import type * as Api from "@/lib/api/generated/types.gen"

/** Each work block in the calendar its task's space sends work blocks to, or in its own while that space has none. */
export const inSpaceCalendars = (
  blocks: ReadonlyArray<Api.BlockEncoded>,
  tasks: ReadonlyArray<Pick<Api.TaskSummaryEncoded, "id" | "space">>,
  spaces: ReadonlyArray<Pick<Api.SpaceEncoded, "id" | "calendar">>
): ReadonlyArray<Api.BlockEncoded> => {
  const spaceOf = new Map(tasks.map((task) => [task.id, task.space]))
  const calendarOf = new Map(spaces.map((space) => [space.id, space.calendar]))
  return blocks.map((block) => {
    const space = spaceOf.get(block.task)
    const calendar = space === undefined ? undefined : calendarOf.get(space)
    return calendar === undefined || calendar === null ? block : { ...block, calendar }
  })
}

/** The synced calendars that are on the calendar. */
export const onTheCalendar = (
  calendars: ReadonlyArray<Pick<Api.CalendarEncoded, "id" | "enabled">>,
  hidden: ReadonlySet<number>
): ReadonlySet<number> =>
  new Set(calendars.filter((calendar) => calendar.enabled && !hidden.has(calendar.id)).map((calendar) => calendar.id))
