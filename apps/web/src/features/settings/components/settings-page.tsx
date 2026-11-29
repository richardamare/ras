import type * as React from "react"
import * as ReactQuery from "@tanstack/react-query"
import * as ReactRouter from "@tanstack/react-router"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"

import * as UseHiddenCalendars from "@/features/calendar/hooks/use-hidden-calendars"
import * as AgentsPane from "@/features/settings/components/agents-pane"
import * as CalendarsPane from "@/features/settings/components/calendars-pane"
import * as ClientsPane from "@/features/settings/components/clients-pane"
import * as ConnectionsPane from "@/features/settings/components/connections-pane"
import * as SettingsSection from "@/features/settings/components/settings-section"
import * as SpacesPane from "@/features/settings/components/spaces-pane"
import * as WeekPreview from "@/features/settings/components/week-preview"
import * as UseCategoryStates from "@/features/settings/hooks/use-category-states"
import * as Categories from "@/features/settings/lib/categories"
import * as Connections from "@/features/settings/lib/connections"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import * as Utils from "@/lib/utils"

const icons: Record<Categories.Category, LucideReact.LucideIcon> = {
  overview: LucideReact.LayoutGridIcon,
  calendars: LucideReact.CalendarDaysIcon,
  spaces: LucideReact.LayersIcon,
  connections: LucideReact.CableIcon,
  agents: LucideReact.BotIcon,
  clients: LucideReact.PlugIcon
}

function CategoryLink({
  category,
  className,
  children
}: {
  category: Categories.Category
  className: string
  children: React.ReactNode
}) {
  return (
    <ReactRouter.Link
      to="/settings/{-$category}"
      params={{ category: Categories.toSegment(category) }}
      className={Utils.cn(
        "outline-none focus-visible:ring-2 focus-visible:ring-ring/50 aria-[current=page]:bg-accent",
        className
      )}
      activeOptions={{ exact: true }}
      activeProps={{ "aria-current": "page" }}
    >
      {children}
    </ReactRouter.Link>
  )
}

function Overview({ states }: { states: UseCategoryStates.CategoryStates }) {
  const { t } = ReactI18next.useTranslation("Settings")
  const connections = ReactQuery.useQuery(Queries.globalConnectionsOptions())
  const failing = Connections.failing(connections.data ?? [])

  return (
    <>
      {failing.length > 0 && (
        <div className="rounded-xl border border-destructive/40 bg-destructive/5">
          <SettingsSection.List label={t("overview.failing")}>
            {failing.map((connection) => (
              <ConnectionsPane.ConnectionRow key={connection.kind} connection={connection} />
            ))}
          </SettingsSection.List>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {Categories.categories
          .filter((category) => category !== "overview")
          .map((category) => {
            const Icon = icons[category]
            return (
              <CategoryLink
                key={category}
                category={category}
                className="grid gap-1 rounded-xl border bg-card p-4 hover:border-primary/40"
              >
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                  {t(`${category}.title`)}
                </span>
                <span
                  className={Utils.cn("text-sm", states[category].alarm ? "text-destructive" : "text-muted-foreground")}
                >
                  {states[category].summary}
                </span>
              </CategoryLink>
            )
          })}
      </div>
    </>
  )
}

/**
 * Settings in panes: the categories with a one-line state each, the open one beside them, and beside Calendars and
 * Spaces this week as they draw it.
 */
export function SettingsPage() {
  const { t } = ReactI18next.useTranslation("Settings")
  const { category: segment } = ReactRouter.useParams({ from: "/_shell/settings/{-$category}" })
  const open = Categories.fromSegment(segment)
  const { hidden, toggle } = UseHiddenCalendars.useHiddenCalendars()
  const states = UseCategoryStates.useCategoryStates(hidden)
  const withWeek = Categories.drawsTheWeek(open)

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      <div className="flex min-h-[32rem] flex-1 overflow-hidden rounded-xl border bg-background">
        <nav aria-label={t("categories")} className="flex w-64 shrink-0 flex-col gap-0.5 overflow-y-auto border-e p-2">
          {Categories.categories.map((category) => {
            const Icon = icons[category]
            return (
              <CategoryLink
                key={category}
                category={category}
                className="flex items-center gap-3 rounded-lg px-3 py-2 hover:bg-accent/60"
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-card">
                  <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
                </span>
                <span className="grid min-w-0">
                  <span className="text-sm font-medium">{t(`${category}.title`)}</span>
                  <span
                    className={Utils.cn(
                      "text-xs",
                      states[category].alarm ? "text-destructive" : "text-muted-foreground"
                    )}
                  >
                    {states[category].summary}
                  </span>
                </span>
              </CategoryLink>
            )
          })}
        </nav>
        <div className={Utils.cn("overflow-y-auto", withWeek ? "w-[34rem] shrink-0 border-e" : "min-w-0 flex-1")}>
          <div className="grid max-w-3xl gap-4 p-6">
            <div className="grid gap-1">
              <h2 className="text-xl font-semibold">{t(`${open}.title`)}</h2>
              <p className="text-sm text-muted-foreground">{t(`${open}.description`)}</p>
            </div>
            {open === "overview" && <Overview states={states} />}
            {open === "calendars" && <CalendarsPane.CalendarsPane hidden={hidden} onToggle={toggle} />}
            {open === "spaces" && <SpacesPane.SpacesPane />}
            {open === "connections" && <ConnectionsPane.ConnectionsPane />}
            {open === "agents" && <AgentsPane.AgentsPane />}
            {open === "clients" && <ClientsPane.ClientsPane />}
          </div>
        </div>
        {withWeek && <WeekPreview.WeekPreview hidden={hidden} />}
      </div>
    </div>
  )
}
