import * as ReactRouter from "@tanstack/react-router"
import * as Nuqs from "nuqs"

import * as Url from "@/features/calendar/lib/url"

/** An older address of the calendar, which opens `/` on the same view, day and item. */
export const Route = ReactRouter.createFileRoute("/_shell/calendar")({
  validateSearch: Nuqs.createStandardSchemaV1(Url.params, { partialOutput: true }),
  beforeLoad: ({ search }) => {
    throw ReactRouter.redirect({ to: "/", search, replace: true })
  }
})
