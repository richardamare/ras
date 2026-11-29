import * as Nuqs from "nuqs"

import * as CalendarUrl from "@/features/calendar/lib/url"
import * as Period from "@/features/insights/lib/period"

export const views = ["report", "timesheet"] as const
export type View = (typeof views)[number]

/** The view, the period and a day in it, which the route validates. */
export const pageParams = {
  view: Nuqs.parseAsStringLiteral(views).withDefault("report"),
  period: Nuqs.parseAsStringLiteral(Period.kinds).withDefault("week"),
  date: CalendarUrl.day
}

/** The view, the period, a day in it and the ticked calendars, `?calendar=101,201`. */
export const params = {
  ...pageParams,
  calendar: Nuqs.parseAsArrayOf(Nuqs.parseAsInteger)
}
