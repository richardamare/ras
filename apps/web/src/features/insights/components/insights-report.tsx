import type * as React from "react"
import * as ReactQuery from "@tanstack/react-query"
import * as ReactI18next from "react-i18next"

import * as Skeleton from "@/components/ui/skeleton"
import * as InsightsChart from "@/features/insights/components/insights-chart"
import * as InsightsLooseEnds from "@/features/insights/components/insights-loose-ends"
import * as InsightsTime from "@/features/insights/components/insights-time"
import * as UseLabels from "@/features/insights/hooks/use-labels"
import * as UsePeriodWork from "@/features/insights/hooks/use-period-work"
import * as Chart from "@/features/insights/lib/chart"
import * as Period from "@/features/insights/lib/period"
import * as Timesheet from "@/features/insights/lib/timesheet"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import type * as Api from "@/lib/api/generated/types.gen"
import * as Utils from "@/lib/utils"

function Card({
  title,
  total,
  className,
  children
}: {
  readonly title: string
  readonly total?: number
  readonly className?: string
  readonly children: React.ReactNode
}) {
  return (
    <section className={Utils.cn("flex flex-col gap-3 rounded-xl border bg-card p-4", className)} aria-label={title}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">{title}</h2>
        {total !== undefined && <InsightsTime.Time minutes={total} className="text-sm font-semibold" />}
      </div>
      {children}
    </section>
  )
}

function Tile({
  label,
  minutes,
  before
}: {
  readonly label: string
  readonly minutes: number
  readonly before: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-0.5 rounded-xl border bg-card px-4 py-3" aria-label={label}>
      <span className="text-sm text-muted-foreground">{label}</span>
      <InsightsTime.Time minutes={minutes} className="text-3xl font-semibold" />
      <span className="text-xs text-muted-foreground">{before}</span>
    </section>
  )
}

function Line({
  label,
  minutes,
  inset
}: {
  readonly label: string
  readonly minutes: number
  readonly inset?: boolean
}) {
  return (
    <li
      className={Utils.cn("flex items-baseline justify-between gap-3 text-sm", inset && "ps-4 text-muted-foreground")}
    >
      <span className="min-w-0 truncate">{label}</span>
      <InsightsTime.Time minutes={minutes} />
    </li>
  )
}

function Swatch({ color }: { readonly color: string }) {
  return <span className="size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
}

function WorkBlocks({ sheet }: { readonly sheet: Timesheet.Timesheet }) {
  const { t } = ReactI18next.useTranslation("Insights")
  const projects = sheet.projects.filter((project) => project.total.taken > 0)
  if (projects.length === 0) return <p className="text-sm text-muted-foreground">{t("nothing")}</p>
  return (
    <ul className="flex flex-col gap-1">
      {projects.flatMap((project, index) => [
        <Line key={`p${index}`} label={project.project ?? t("noProject")} minutes={project.total.taken} />,
        ...project.tasks
          .filter((task) => task.total.taken > 0)
          .map((task, at) => (
            <Line key={`p${index}t${at}`} label={task.task ?? t("unknownTask")} minutes={task.total.taken} inset />
          ))
      ])}
    </ul>
  )
}

/**
 * The Insights as figures: the time taken and still planned beside the previous period's, the period's parts stacked
 * by calendar, the tables that read the chart in numbers, the breakdowns and the loose ends.
 */
export function InsightsReport({
  insights,
  calendars,
  anchor
}: {
  readonly insights: UseLabels.Insights
  readonly calendars: ReadonlyArray<Api.CalendarEncoded>
  readonly anchor: string
}) {
  const { t } = ReactI18next.useTranslation("Insights")
  const labels = UseLabels.useLabels()
  const kind = insights.period.kind
  const ids = calendars.map((calendar) => calendar.id)
  const previous = ReactQuery.useQuery(
    Queries.calendarInsightsOptions({
      query: { kind, date: Period.step(kind, anchor, -1), calendar: ids.map(String) }
    })
  )
  const { work } = UsePeriodWork.usePeriodWork(insights)
  const sheet = work === undefined ? undefined : Timesheet.timesheet({ ...work, insights, calendars: ids })
  const beforeOf = (minutes: number | undefined) => (
    <>
      {t(`previous.${kind}`)}{" "}
      {minutes === undefined ? "…" : <InsightsTime.Time minutes={minutes} className="text-xs" />}
    </>
  )
  const own = new Map(insights.calendars.map((one) => [one.calendar, one]))

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Tile label={t("taken")} minutes={insights.taken} before={beforeOf(previous.data?.taken)} />
        <Tile label={t("planned")} minutes={insights.planned} before={beforeOf(previous.data?.planned)} />
      </div>

      <Card title={t(`chart.title.${kind}`)}>
        {work === undefined ? (
          <Skeleton.Skeleton className="h-64 w-full" />
        ) : (
          <InsightsChart.InsightsChart
            kind={kind}
            calendars={calendars}
            bars={Chart.bars(insights.parts, calendars, work.events, work.now)}
          />
        )}
      </Card>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title={t(`parts.${kind}`)}>
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th />
                <th className="text-start font-medium">{t("taken")}</th>
                <th className="text-start font-medium">{t("planned")}</th>
              </tr>
            </thead>
            <tbody>
              {insights.parts.map((part) => (
                <tr key={part.first}>
                  <td className="py-0.5 pe-3 first-letter:uppercase">{labels.part(kind, part)}</td>
                  <td>
                    <InsightsTime.Time minutes={part.taken} />
                  </td>
                  <td className="text-muted-foreground">
                    <InsightsTime.Time minutes={part.planned} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title={t("perCalendar")}>
          <table className="w-full text-sm">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <th />
                <th className="text-start font-medium">{t("taken")}</th>
                <th className="text-start font-medium">{t("planned")}</th>
              </tr>
            </thead>
            <tbody>
              {calendars.map((calendar) => (
                <tr key={calendar.id}>
                  <td className="py-0.5 pe-3">
                    <span className="flex items-center gap-2">
                      <Swatch color={calendar.color} />
                      {calendar.name}
                    </span>
                  </td>
                  <td>
                    <InsightsTime.Time minutes={own.get(calendar.id)?.taken ?? 0} />
                  </td>
                  <td className="text-muted-foreground">
                    <InsightsTime.Time minutes={own.get(calendar.id)?.planned ?? 0} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <Card title={t("workBlocks")} total={insights.workBlocks.minutes}>
          {sheet === undefined ? <Skeleton.Skeleton className="h-16 w-full" /> : <WorkBlocks sheet={sheet} />}
        </Card>

        <Card title={t("otherEvents")} total={insights.otherEvents.minutes}>
          {insights.otherEvents.titles.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("nothing")}</p>
          ) : (
            <ul className="flex flex-col gap-1">
              {insights.otherEvents.titles
                .toSorted((a, b) => b.minutes - a.minutes)
                .map((title) => (
                  <Line key={title.title} label={title.title || t("untitled")} minutes={title.minutes} />
                ))}
            </ul>
          )}
        </Card>

        <Card title={t("looseEnds.title")} className="lg:col-span-2">
          <InsightsLooseEnds.InsightsLooseEnds insights={insights} />
        </Card>
      </div>
    </div>
  )
}
