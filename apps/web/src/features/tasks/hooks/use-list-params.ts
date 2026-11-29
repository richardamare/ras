import * as Nuqs from "nuqs"

import * as Groups from "@/features/tasks/lib/groups"

/** The Tasks list's search, grouping, and whether it shows done tasks too. */
export const useListParams = () =>
  Nuqs.useQueryStates({
    q: Nuqs.parseAsString.withDefault(""),
    group: Nuqs.parseAsStringLiteral(Groups.groupings).withDefault("project"),
    show: Nuqs.parseAsStringLiteral(["open", "all"] as const).withDefault("open")
  })
