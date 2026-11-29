import * as ReactQuery from "@tanstack/react-query"
import * as ReactI18next from "react-i18next"

import type * as Categories from "@/features/settings/lib/categories"
import * as Connections from "@/features/settings/lib/connections"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"

export interface State {
  readonly summary: string
  readonly alarm: boolean
}

export type CategoryStates = Record<Categories.Category, State>

/** The one line each category's entry shows under its title, red when it needs the owner. */
export const useCategoryStates = (hidden: ReadonlySet<number>): CategoryStates => {
  const { t } = ReactI18next.useTranslation("Settings")
  const calendars = ReactQuery.useQuery(Queries.calendarCalendarsOptions({ query: { includeDisabled: "true" } }))
  const spaces = ReactQuery.useQuery(Queries.workSpacesOptions())
  const connections = ReactQuery.useQuery(Queries.globalConnectionsOptions())
  const agents = ReactQuery.useQuery(Queries.globalAgentsOptions())
  const clients = ReactQuery.useQuery(Queries.globalClientsOptions())

  const synced = (calendars.data ?? []).filter((calendar) => calendar.enabled)
  const live = (spaces.data ?? []).filter((space) => !space.archived)
  const all = connections.data ?? []
  const failing = Connections.failing(all).length
  const quiet = (summary: string): State => ({ summary, alarm: false })

  return {
    overview:
      failing > 0 ? { summary: t("summary.needsYou", { count: failing }), alarm: true } : quiet(t("summary.allGood")),
    calendars: quiet(
      t("summary.calendars", {
        synced: synced.length,
        hidden: synced.filter((calendar) => hidden.has(calendar.id)).length
      })
    ),
    spaces: quiet(
      t("summary.spaces", {
        count: live.length,
        name: live.find((space) => space.default)?.name ?? t("summary.noDefault")
      })
    ),
    connections:
      failing > 0
        ? { summary: t("summary.failing", { count: failing }), alarm: true }
        : all.length > 0 && all.every((connection) => connection.state === "sample")
          ? quiet(t("connections.state.sample"))
          : quiet(
              t("summary.connected", {
                connected: all.filter((connection) => connection.state === "connected").length,
                count: all.length
              })
            ),
    agents: quiet(t("summary.agents", { count: (agents.data ?? []).filter((agent) => !agent.archived).length })),
    clients: quiet(t("summary.clients", { count: (clients.data ?? []).length }))
  }
}
