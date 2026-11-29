import * as ReactQuery from "@tanstack/react-query"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"

import * as Skeleton from "@/components/ui/skeleton"
import * as TimeGrid from "@/features/calendar/components/time-grid"
import * as Grid from "@/features/calendar/lib/grid"
import * as WeekPreviewLib from "@/features/settings/lib/week-preview"
import * as UseNow from "@/hooks/use-now"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"

const ignore = () => {}

/** This week on the calendar's time grid as the settings beside it draw it, to look at only. */
export function WeekPreview({ hidden }: { hidden: ReadonlySet<number> }) {
  const { t } = ReactI18next.useTranslation("Settings")
  const now = UseNow.useNow(60_000)
  const days = Grid.daysOf("week", now.slice(0, 10))
  const span = Grid.windowOf(days)

  const events = ReactQuery.useQuery(Queries.calendarEventsOptions({ query: span }))
  const blocks = ReactQuery.useQuery(Queries.workBlocksOptions({ query: span }))
  const calendars = ReactQuery.useQuery(Queries.calendarCalendarsOptions({ query: { includeDisabled: "true" } }))
  const spaces = ReactQuery.useQuery(Queries.workSpacesOptions())
  const tasks = ReactQuery.useQuery(Queries.workTasksOptions())

  const colors = new Map((calendars.data ?? []).map((calendar) => [calendar.id, calendar.color]))
  const drawn = Grid.shown(
    events.data ?? [],
    WeekPreviewLib.inSpaceCalendars(blocks.data ?? [], tasks.data ?? [], spaces.data ?? []),
    WeekPreviewLib.onTheCalendar(calendars.data ?? [], hidden)
  )

  return (
    <section aria-label={t("week.label")} className="flex min-h-0 min-w-0 flex-1 flex-col">
      <p className="flex h-9 shrink-0 items-center gap-2 border-b px-4 text-xs text-muted-foreground">
        <LucideReact.EyeIcon className="size-3.5" aria-hidden="true" />
        {t("week.label")}
      </p>
      {events.isPending || blocks.isPending ? (
        <Skeleton.Skeleton className="m-4 flex-1" />
      ) : (
        // The grid still scrolls, but nothing on it takes a press: changing the week belongs to the calendar.
        <div className="flex min-h-0 flex-1 flex-col [&>*_*]:pointer-events-none">
          <TimeGrid.TimeGrid
            days={days}
            events={drawn.events}
            blocks={drawn.blocks}
            tasks={[]}
            now={now}
            colorOf={(calendar) => colors.get(calendar) ?? "var(--primary)"}
            canMove={() => false}
            onOpen={ignore}
            onOpenTask={ignore}
            onCreate={ignore}
            onMove={ignore}
            onPlanTask={ignore}
            onConfirmDay={ignore}
          />
        </div>
      )}
    </section>
  )
}
