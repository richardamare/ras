import type * as React from "react"
import * as ReactQuery from "@tanstack/react-query"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"
import * as Nuqs from "nuqs"

import * as IconButton from "@/components/icon-button"
import * as Button from "@/components/ui/button"
import * as Skeleton from "@/components/ui/skeleton"
import * as InsightsReport from "@/features/insights/components/insights-report"
import * as InsightsTimesheet from "@/features/insights/components/insights-timesheet"
import * as UseChosenCalendars from "@/features/insights/hooks/use-chosen-calendars"
import * as UseLabels from "@/features/insights/hooks/use-labels"
import * as Period from "@/features/insights/lib/period"
import * as Url from "@/features/insights/lib/url"
import * as Work from "@/features/tasks/lib/work"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import * as Prague from "@/lib/prague"

function Switch<A extends string>({
  label,
  options,
  value,
  name,
  onChange
}: {
  readonly label: string
  readonly options: ReadonlyArray<A>
  readonly value: A
  readonly name: (option: A) => string
  readonly onChange: (option: A) => void
}) {
  return (
    <div className="flex rounded-md border p-0.5" role="group" aria-label={label}>
      {options.map((option) => (
        <Button.Button
          key={option}
          size="sm"
          variant={option === value ? "secondary" : "ghost"}
          aria-pressed={option === value}
          onClick={() => onChange(option)}
        >
          {name(option)}
        </Button.Button>
      ))}
    </div>
  )
}

/** One period and one choice of calendars, read as the report or as the timesheet. */
export function InsightsPage() {
  const { t } = ReactI18next.useTranslation("Insights")
  const labels = UseLabels.useLabels()
  const [{ view, period, date }, setUrl] = Nuqs.useQueryStates(Url.params)
  const today = Prague.today()
  const anchor = date ?? today
  const calendars = ReactQuery.useQuery(Queries.calendarCalendarsOptions())
  const shown = (calendars.data ?? []).filter((calendar) => calendar.enabled)
  const { chosen, toggle } = UseChosenCalendars.useChosenCalendars(
    calendars.data === undefined ? undefined : shown.map((calendar) => calendar.id)
  )
  const counted = shown.filter((calendar) => chosen.includes(calendar.id))
  const ticked = chosen.length > 0

  const insights = ReactQuery.useQuery({
    ...Queries.calendarInsightsOptions({ query: { kind: period, date: anchor, calendar: chosen.map(String) } }),
    enabled: ticked
  })

  const show = (next: Partial<{ view: Url.View; period: Period.Kind; date: string }>) =>
    void setUrl(next, { history: "push" })
  const first = Period.first(period, anchor)
  const last = Prague.addDays(Period.step(period, first, 1), -1)

  const body = () => {
    if (!ticked)
      return (
        <p className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
          {t("noneChosen")}
        </p>
      )
    if (insights.error !== null)
      return (
        <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {Work.reasonOf(insights.error) ?? t("unreachable")}
        </p>
      )
    if (insights.data === undefined || calendars.data === undefined)
      return <Skeleton.Skeleton className="h-64 w-full" />
    return view === "report" ? (
      <InsightsReport.InsightsReport insights={insights.data} calendars={counted} anchor={anchor} />
    ) : (
      <InsightsTimesheet.InsightsTimesheet insights={insights.data} calendars={chosen} />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex items-center gap-1">
          <IconButton.IconButton
            label={t(`previous.${period}`)}
            variant="outline"
            onClick={() => show({ date: Period.step(period, anchor, -1) })}
          >
            <LucideReact.ChevronLeftIcon />
          </IconButton.IconButton>
          <Button.Button
            variant="outline"
            disabled={Period.contains(period, anchor, today)}
            onClick={() => show({ date: today })}
          >
            {t("today")}
          </Button.Button>
          <IconButton.IconButton
            label={t(`next.${period}`)}
            variant="outline"
            onClick={() => show({ date: Period.step(period, anchor, 1) })}
          >
            <LucideReact.ChevronRightIcon />
          </IconButton.IconButton>
        </div>
        <h1 className="me-auto text-2xl font-semibold tracking-tight first-letter:uppercase">
          {labels.period(period, first, last)}
        </h1>
        <Switch
          label={t("view.label")}
          options={Url.views}
          value={view}
          name={(option) => t(`view.${option}`)}
          onChange={(option) => show({ view: option })}
        />
        <Switch
          label={t("period.label")}
          options={Period.kinds}
          value={period}
          name={(option) => t(`period.${option}`)}
          onChange={(option) => show({ period: option, date: anchor })}
        />
      </div>

      <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl border bg-card px-4 py-2">
        <legend className="px-1 text-xs font-semibold text-muted-foreground">{t("calendars")}</legend>
        {calendars.isPending && <Skeleton.Skeleton className="h-5 w-48" />}
        {shown.map((calendar) => (
          <label key={calendar.id} className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={chosen.includes(calendar.id)}
              onChange={() => toggle(calendar.id)}
              className="size-4 shrink-0 cursor-pointer accent-(--calendar-color)"
              style={{ "--calendar-color": calendar.color } as React.CSSProperties}
            />
            <span>{calendar.name}</span>
            {!calendar.writable && <LucideReact.LockIcon className="size-3 text-muted-foreground" />}
          </label>
        ))}
      </fieldset>

      {body()}
    </div>
  )
}
