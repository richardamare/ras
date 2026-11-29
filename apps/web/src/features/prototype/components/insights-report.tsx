import * as LucideReact from "lucide-react"

import type * as UseInsightsPeriod from "@/features/prototype/hooks/use-insights-period"
import type * as UsePrototypeWeek from "@/features/prototype/hooks/use-prototype-week"
import * as Insights from "@/features/prototype/lib/insights"
import * as Sample from "@/features/prototype/lib/sample"
import * as Utils from "@/lib/utils"

/*
 * PROTOTYPE: the Insights report. Totals first, then one chart of the period's parts stacked by calendar (taken
 * solid, still planned hatched), then the breakdowns and the loose ends beside them.
 */

function Card({
  title,
  aside,
  children
}: {
  readonly title: string
  readonly aside?: string | undefined
  readonly children: React.ReactNode
}) {
  return (
    <section className="flex flex-col gap-3 rounded-xl border bg-card p-4">
      <h2 className="flex items-baseline justify-between text-sm font-semibold">
        {title}
        {aside !== undefined && <span className="text-sm tabular-nums">{aside}</span>}
      </h2>
      {children}
    </section>
  )
}

function Chart({
  period,
  all
}: {
  readonly period: UseInsightsPeriod.InsightsPeriod
  readonly all: ReadonlyArray<Insights.Entry>
}) {
  const parts = Insights.parts(period.kind, period.days).map((part) => {
    const mine = all.filter((one) => part.days.includes(one.day))
    return {
      ...part,
      ...Insights.total(mine),
      calendars: Sample.calendars.map((calendar) => ({
        calendar,
        ...Insights.total(mine.filter((one) => one.calendar === calendar.id))
      }))
    }
  })
  const most = Math.max(60, ...parts.map((part) => part.taken + part.planned))

  return (
    <div className="grid gap-2">
      <div className="flex h-56 items-end gap-3 border-b">
        {parts.map((part) => (
          <div key={part.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1">
            <span className="text-xs text-muted-foreground tabular-nums">
              {part.taken + part.planned > 0 && Insights.hours(part.taken + part.planned)}
            </span>
            <div
              className="flex w-full max-w-16 flex-col-reverse gap-[2px]"
              style={{ height: `${((part.taken + part.planned) / most) * 100}%` }}
            >
              {part.calendars.flatMap(({ calendar, taken, planned }) => [
                taken > 0 && (
                  <span
                    key={`${calendar.id}-t`}
                    className="block w-full first:rounded-b-sm last:rounded-t-[4px]"
                    style={{ flexGrow: taken, backgroundColor: calendar.color }}
                    title={`${calendar.name}: ${Insights.hours(taken)} taken`}
                  />
                ),
                planned > 0 && (
                  <span
                    key={`${calendar.id}-p`}
                    className="block w-full last:rounded-t-[4px]"
                    style={{
                      flexGrow: planned,
                      background: `repeating-linear-gradient(135deg, ${calendar.color} 0 2px, transparent 2px 5px)`,
                      opacity: 0.55
                    }}
                    title={`${calendar.name}: ${Insights.hours(planned)} still planned`}
                  />
                )
              ])}
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-3">
        {parts.map((part) => (
          <span key={part.label} className="min-w-0 flex-1 truncate text-center text-xs text-muted-foreground">
            {Insights.partLabel(period.kind, part)}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-xs">
        {Sample.calendars
          .filter((calendar) => period.chosen.has(calendar.id))
          .map((calendar) => (
            <span key={calendar.id} className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm" style={{ backgroundColor: calendar.color }} />
              {calendar.name}
            </span>
          ))}
        <span className="flex items-center gap-1.5 text-muted-foreground">
          <span className="size-2.5 rounded-sm bg-[repeating-linear-gradient(135deg,var(--muted-foreground)_0_2px,transparent_2px_5px)]" />
          still planned
        </span>
      </div>
    </div>
  )
}

export function ReportView({
  week,
  period
}: {
  readonly week: UsePrototypeWeek.PrototypeWeek
  readonly period: UseInsightsPeriod.InsightsPeriod
}) {
  const source = Insights.sourceOf(week, period.chosen)
  const all = Insights.entries(source, period.days)
  const before = Insights.total(Insights.entries(source, period.previousDays))
  const totals = Insights.total(all)
  const work = Insights.total(all.filter((one) => one.kind === "work"))
  const sheet = Insights.timesheet(source, all)
  const meetings = Insights.meetingsByTitle(all).slice(0, 8)
  const ends = Insights.looseEnds(source, week.today)
  const delta = totals.taken - before.taken

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-5">
      <div className="grid grid-cols-4 gap-3">
        {[
          {
            label: "Taken",
            value: Insights.hours(totals.taken),
            hint: `${Insights.hours(work.taken)} of it in work blocks`
          },
          {
            label: "Still planned",
            value: Insights.hours(totals.planned),
            hint: period.holdsToday ? "until the period ends" : "—"
          },
          {
            label: `Previous ${period.kind}`,
            value: Insights.hours(before.taken),
            hint: `${delta >= 0 ? "+" : "−"}${Insights.hours(Math.abs(delta))} this ${period.kind} so far`
          },
          {
            label: "Meetings share",
            value: `${totals.taken === 0 ? 0 : Math.round(((totals.taken - work.taken) / totals.taken) * 100)} %`,
            hint: "of the time taken"
          }
        ].map((tile) => (
          <div key={tile.label} className="grid gap-0.5 rounded-xl border bg-card px-4 py-3">
            <span className="text-xs text-muted-foreground">{tile.label}</span>
            <span className="text-3xl font-semibold tabular-nums">{tile.value}</span>
            <span className="text-xs text-muted-foreground">{tile.hint}</span>
          </div>
        ))}
      </div>
      <Card title={`By ${period.kind === "week" ? "day" : period.kind === "month" ? "week" : "month"}`}>
        <Chart period={period} all={all} />
      </Card>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        <Card title="Per calendar">
          <ul className="grid gap-2">
            {Insights.byCalendar(all, Sample.calendars).map(({ calendar, taken, planned }) => (
              <li
                key={calendar.id}
                className="grid grid-cols-[8rem_minmax(0,1fr)_4rem_4rem] items-center gap-3 text-sm"
              >
                <span className="flex items-center gap-2">
                  <span className="size-2.5 rounded-sm" style={{ backgroundColor: calendar.color }} />
                  {calendar.name}
                </span>
                <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${(taken / Math.max(1, totals.taken)) * 100}%`,
                      backgroundColor: calendar.color
                    }}
                  />
                </span>
                <span className="text-end tabular-nums">{Insights.hours(taken)}</span>
                <span className="text-end text-muted-foreground tabular-nums">+{Insights.hours(planned)}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Loose ends" aside={period.holdsToday ? undefined : "only for the current period"}>
          {period.holdsToday ? (
            <ul className="grid gap-1.5 text-sm">
              {[
                { icon: LucideReact.MailQuestionIcon, count: ends.unanswered.length, text: "invitations to answer" },
                { icon: LucideReact.SquareDashedIcon, count: ends.drafts.length, text: "drafts not confirmed" },
                { icon: LucideReact.FlagIcon, count: ends.overdue.length, text: "tasks past their deadline" },
                { icon: LucideReact.HourglassIcon, count: ends.over.length, text: "tasks over their estimate" }
              ].map((one) => (
                <li
                  key={one.text}
                  className={Utils.cn("flex items-center gap-2", one.count === 0 && "text-muted-foreground")}
                >
                  <one.icon className={Utils.cn("size-4", one.count > 0 && "text-warning")} />
                  <span className="font-semibold tabular-nums">{one.count}</span> {one.text}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">Nothing to tie for a period that is over.</p>
          )}
        </Card>
        <Card title="Work blocks" aside={Insights.hours(work.taken)}>
          <ul className="grid gap-1 text-sm">
            {sheet.flatMap((project) => [
              <li key={project.name} className="flex justify-between font-medium">
                <span>{project.name}</span>
                <span className="tabular-nums">{Insights.hours(project.minutes)}</span>
              </li>,
              ...project.tasks.map((task) => (
                <li key={`${project.name}-${task.task}`} className="flex justify-between ps-4 text-muted-foreground">
                  <span className="truncate">{task.title}</span>
                  <span className="tabular-nums">{Insights.hours(task.minutes)}</span>
                </li>
              ))
            ])}
          </ul>
        </Card>
        <Card title="Meetings and other events" aside={Insights.hours(totals.taken - work.taken)}>
          <ul className="grid gap-1 text-sm">
            {meetings.map((one) => (
              <li key={one.title} className="flex items-center gap-2">
                <span className="size-2 rounded-sm" style={{ backgroundColor: week.colorOf(one.calendar) }} />
                <span className="min-w-0 flex-1 truncate">{one.title}</span>
                <span className="text-xs text-muted-foreground">×{one.count}</span>
                <span className="w-12 text-end tabular-nums">{Insights.hours(one.minutes)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
