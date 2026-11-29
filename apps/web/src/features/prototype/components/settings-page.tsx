import * as React from "react"
import * as LucideReact from "lucide-react"

import * as DayGrid from "@/features/prototype/components/day-grid"
import * as PageFrame from "@/features/prototype/components/page-frame"
import type * as Rail from "@/features/prototype/components/rail"
import * as Bits from "@/features/prototype/components/settings-bits"
import * as UseSettingsSample from "@/features/prototype/hooks/use-settings-sample"
import type * as UsePrototypeWeek from "@/features/prototype/hooks/use-prototype-week"
import * as Week from "@/features/prototype/lib/week"
import * as Utils from "@/lib/utils"

/*
 * PROTOTYPE: Settings as two panes, a list of categories with a one-line state each and the open category beside
 * it, opening on an overview of what needs attention. Calendars and Spaces also show this week as those settings
 * draw it, so each change is judged by what it does to the calendar.
 */

type Props = { readonly week: UsePrototypeWeek.PrototypeWeek; readonly nav: Rail.Nav }
type Pane = "overview" | "calendars" | "spaces" | "connections" | "agents" | "clients"

const drawsTheWeek: ReadonlyArray<Pane> = ["calendars", "spaces"]

function previewOf(
  week: UsePrototypeWeek.PrototypeWeek,
  settings: UseSettingsSample.SettingsSample
): UsePrototypeWeek.PrototypeWeek {
  const visible = new Set(
    settings.calendars.filter((calendar) => calendar.enabled && calendar.shown).map((calendar) => calendar.id)
  )
  const calendarOfTask = (task: string) =>
    settings.spaces.find((space) => space.id === week.taskOf(task)?.space)?.calendar ?? null
  return {
    ...week,
    events: week.events.filter((event) => visible.has(event.calendar)),
    blocks: week.blocks.flatMap((block) => {
      const calendar = calendarOfTask(block.task)
      return calendar === null || visible.has(calendar) ? [{ ...block, calendar: calendar ?? block.calendar }] : []
    })
  }
}

export function SettingsPage({ week, nav }: Props) {
  const settings = UseSettingsSample.useSettingsSample()
  const [pane, setPane] = React.useState<Pane>("overview")
  const synced = settings.calendars.filter((calendar) => calendar.enabled)
  const hidden = synced.filter((calendar) => !calendar.shown)
  const live = settings.spaces.filter((space) => !space.archived)

  const entries: ReadonlyArray<{
    pane: Pane
    title: string
    icon: LucideReact.LucideIcon
    summary: string
    alarm?: boolean
    description: string
  }> = [
    {
      pane: "overview",
      title: "Overview",
      icon: LucideReact.LayoutGridIcon,
      summary: settings.failing > 0 ? `${settings.failing} thing needs you` : "All good",
      alarm: settings.failing > 0,
      description: "What needs attention, and the state of everything else."
    },
    {
      pane: "calendars",
      title: "Calendars",
      icon: LucideReact.CalendarDaysIcon,
      summary: `${synced.length} synced · ${hidden.length} off the calendar`,
      description: "Synced calendars count toward free time. One off the calendar stays synced."
    },
    {
      pane: "spaces",
      title: "Spaces",
      icon: LucideReact.LayersIcon,
      summary: `${live.length} spaces · default ${live.find((space) => space.default)?.name ?? "none"}`,
      description: "Where work belongs, and the calendar its work blocks go to."
    },
    {
      pane: "connections",
      title: "Connections",
      icon: LucideReact.CableIcon,
      summary: settings.failing > 0 ? `${settings.failing} failing` : "All connected",
      alarm: settings.failing > 0,
      description: "The outside systems ras reads and writes."
    },
    {
      pane: "agents",
      title: "Agents",
      icon: LucideReact.BotIcon,
      summary: `${settings.agents.filter((agent) => !agent.archived).length} active`,
      description: "The names your bots act under; each write they make is audited with it."
    },
    {
      pane: "clients",
      title: "MCP clients",
      icon: LucideReact.PlugIcon,
      summary: `${settings.clients.length} connected`,
      description: "Apps you allowed to reach ras through the connector."
    }
  ]
  const open = entries.find((entry) => entry.pane === pane) ?? entries[0]!
  const withWeek = drawsTheWeek.includes(pane)

  return (
    <PageFrame.PageFrame week={week} nav={nav} title="Settings">
      <div className="flex min-h-0 flex-1">
        <nav className="flex w-64 shrink-0 flex-col gap-0.5 overflow-y-auto border-e bg-sidebar p-2">
          {entries.map((entry) => (
            <button
              key={entry.pane}
              type="button"
              onClick={() => setPane(entry.pane)}
              className={Utils.cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-start hover:bg-accent/60",
                entry.pane === pane && "bg-accent"
              )}
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-card">
                <entry.icon className="size-4 text-muted-foreground" />
              </span>
              <span className="grid min-w-0">
                <span className="text-sm font-medium">{entry.title}</span>
                <span
                  className={Utils.cn(
                    "truncate text-xs",
                    entry.alarm === true ? "text-destructive" : "text-muted-foreground"
                  )}
                >
                  {entry.summary}
                </span>
              </span>
            </button>
          ))}
        </nav>
        <div className={Utils.cn("overflow-y-auto", withWeek ? "w-[34rem] shrink-0 border-e" : "min-w-0 flex-1")}>
          <div className="grid max-w-3xl gap-4 p-6">
            <div className="grid gap-1">
              <h2 className="text-2xl font-semibold">{open.title}</h2>
              <p className="text-sm text-muted-foreground">{open.description}</p>
            </div>
            {pane === "overview" && (
              <div className="grid gap-3">
                {settings.connections
                  .filter((connection) => connection.state === "failing")
                  .map((connection) => (
                    <div
                      key={connection.kind}
                      className="rounded-xl border border-destructive/40 bg-destructive/5 px-4"
                    >
                      <Bits.ConnectionRow settings={settings} connection={connection} />
                    </div>
                  ))}
                <div className="grid grid-cols-2 gap-3">
                  {entries.slice(1).map((entry) => (
                    <button
                      key={entry.pane}
                      type="button"
                      onClick={() => setPane(entry.pane)}
                      className="grid gap-1 rounded-xl border bg-card p-4 text-start hover:border-primary/40"
                    >
                      <span className="flex items-center gap-2 text-sm font-semibold">
                        <entry.icon className="size-4 text-muted-foreground" />
                        {entry.title}
                      </span>
                      <span
                        className={Utils.cn(
                          "text-sm",
                          entry.alarm === true ? "text-destructive" : "text-muted-foreground"
                        )}
                      >
                        {entry.summary}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="divide-y rounded-xl border bg-card px-4 empty:hidden">
              {pane === "calendars" &&
                settings.calendars.map((calendar) => (
                  <Bits.CalendarRow key={calendar.id} settings={settings} calendar={calendar} />
                ))}
              {pane === "spaces" && (
                <>
                  {settings.spaces.map((space) => (
                    <div key={space.id} className="py-1">
                      <Bits.SpaceRow settings={settings} space={space} />
                      <p className="ps-6 pb-1 text-xs text-muted-foreground">
                        {Week.span(
                          week.blocks
                            .filter((block) => week.taskOf(block.task)?.space === space.id && block.end !== null)
                            .reduce((sum, block) => sum + Week.minutesOf(block), 0)
                        )}{" "}
                        of work blocks this week ·{" "}
                        {week.tasks.filter((task) => task.space === space.id && task.status !== "done").length} open
                        tasks
                      </p>
                    </div>
                  ))}
                  <div className="pb-2">
                    <Bits.AddSpace settings={settings} />
                  </div>
                </>
              )}
              {pane === "connections" &&
                settings.connections.map((connection) => (
                  <Bits.ConnectionRow key={connection.kind} settings={settings} connection={connection} />
                ))}
              {pane === "agents" &&
                settings.agents.map((agent) => <Bits.AgentRow key={agent.slug} settings={settings} agent={agent} />)}
              {pane === "clients" &&
                settings.clients.map((client) => (
                  <Bits.ClientRow key={client.id} settings={settings} client={client} />
                ))}
            </div>
          </div>
        </div>
        {withWeek && (
          <div className="flex min-w-0 flex-1 flex-col">
            <p className="flex h-9 shrink-0 items-center gap-2 border-b px-4 text-xs text-muted-foreground">
              <LucideReact.EyeIcon className="size-3.5" />
              This week as these settings draw it
            </p>
            <DayGrid.DayGrid week={previewOf(week, settings)} days={week.days} />
          </div>
        )}
      </div>
    </PageFrame.PageFrame>
  )
}
