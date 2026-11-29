import * as React from "react"
import * as LucideReact from "lucide-react"

import * as Button from "@/components/ui/button"
import type * as UseInsightsPeriod from "@/features/prototype/hooks/use-insights-period"
import type * as UsePrototypeWeek from "@/features/prototype/hooks/use-prototype-week"
import * as Insights from "@/features/prototype/lib/insights"
import * as Prague from "@/lib/prague"
import * as Utils from "@/lib/utils"

/*
 * PROTOTYPE: the Insights timesheet. Work by project and task, then meetings by title, against the period's parts
 * (a week's days, a month's weeks, a quarter's months), with totals both ways. Time still planned shows faded, so a
 * period can be billed before it ends; counting the Consulting calendar alone gives what a client is invoiced.
 */

type Cell = { readonly taken: number; readonly planned: number }
type Row = {
  readonly key: string
  readonly label: string
  readonly color?: string
  readonly cells: ReadonlyArray<Cell>
  readonly strong?: boolean
}

const sum = (cells: ReadonlyArray<Cell>) =>
  cells.reduce((all, cell) => ({ taken: all.taken + cell.taken, planned: all.planned + cell.planned }), {
    taken: 0,
    planned: 0
  })

export function TimesheetView({
  week,
  period
}: {
  readonly week: UsePrototypeWeek.PrototypeWeek
  readonly period: UseInsightsPeriod.InsightsPeriod
}) {
  const [decimal, setDecimal] = React.useState(false)
  const [copied, setCopied] = React.useState(false)
  const source = Insights.sourceOf(week, period.chosen)
  const all = Insights.entries(source, period.days)
  const parts = Insights.parts(period.kind, period.days)
  const cellsOf = (match: (entry: Insights.Entry) => boolean) =>
    parts.map((part) => Insights.total(all.filter((one) => part.days.includes(one.day) && match(one))))

  const projectOf = (task: string | null) =>
    week.projects.find((project) => project.id === source.tasks.find((one) => one.id === task)?.project)?.name ??
    "No project"
  const work = all.filter((one) => one.kind === "work")
  const meetings = all.filter((one) => one.kind === "meeting")
  const rows: Array<Row> = []
  for (const project of new Set(work.map((one) => projectOf(one.task)))) {
    rows.push({
      key: `p-${project}`,
      label: project,
      strong: true,
      cells: cellsOf((one) => one.kind === "work" && projectOf(one.task) === project)
    })
    for (const task of new Set(work.filter((one) => projectOf(one.task) === project).map((one) => one.task)))
      rows.push({
        key: `t-${task}`,
        label: source.tasks.find((one) => one.id === task)?.title ?? "Unknown task",
        color: week.colorOf(work.find((one) => one.task === task)?.calendar ?? 0),
        cells: cellsOf((one) => one.kind === "work" && one.task === task)
      })
  }
  if (meetings.length > 0)
    rows.push({
      key: "meetings",
      label: "Meetings and other events",
      strong: true,
      cells: cellsOf((one) => one.kind === "meeting")
    })
  for (const title of new Set(meetings.map((one) => one.title)))
    rows.push({
      key: `m-${title}`,
      label: title,
      color: week.colorOf(meetings.find((one) => one.title === title)?.calendar ?? 0),
      cells: cellsOf((one) => one.kind === "meeting" && one.title === title)
    })
  const totals = cellsOf(() => true)

  const show = (minutes: number) =>
    minutes === 0 ? "" : decimal ? (minutes / 60).toFixed(2) : Prague.duration(minutes)
  const labels = parts.map((part) => Insights.partLabel(period.kind, part))

  const copy = () => {
    const lines = [
      ["", ...labels, "Total"].join("\t"),
      ...rows.map((row) =>
        [row.label, ...row.cells.map((cell) => show(cell.taken)), show(sum(row.cells).taken)].join("\t")
      )
    ]
    void navigator.clipboard.writeText(lines.join("\n")).then(() => setCopied(true))
  }

  const grid = { gridTemplateColumns: `minmax(16rem, 1fr) repeat(${parts.length}, 5.5rem) 6rem` }

  const value = (key: string, cell: Cell, className: string) => (
    <span key={key} className={className}>
      {show(cell.taken)}
      {cell.planned > 0 && (
        <span className="block text-xs font-normal text-muted-foreground italic">+{show(cell.planned)}</span>
      )}
    </span>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex shrink-0 items-center justify-end gap-1 border-b px-5 py-1.5">
        <span className="me-auto text-xs text-muted-foreground">
          Faded +time is still planned. Copying takes the time taken only.
        </span>
        <Button.Button size="sm" variant={decimal ? "ghost" : "secondary"} onClick={() => setDecimal(false)}>
          h:mm
        </Button.Button>
        <Button.Button size="sm" variant={decimal ? "secondary" : "ghost"} onClick={() => setDecimal(true)}>
          decimal
        </Button.Button>
        <Button.Button size="sm" variant="outline" onClick={copy}>
          {copied ? <LucideReact.CheckIcon /> : <LucideReact.CopyIcon />}
          Copy for a spreadsheet
        </Button.Button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto">
        <div
          className="sticky top-0 z-10 grid border-b bg-muted/80 text-xs font-medium text-muted-foreground backdrop-blur"
          style={grid}
        >
          <span className="px-5 py-2">What</span>
          {parts.map((part, index) => (
            <span
              key={part.label}
              className={Utils.cn(
                "py-2 pe-3 text-end",
                part.days.includes(week.today) && "font-semibold text-destructive"
              )}
            >
              {labels[index]}
            </span>
          ))}
          <span className="py-2 pe-5 text-end">Total</span>
        </div>
        {rows.map((row) => (
          <div
            key={row.key}
            className={Utils.cn(
              "grid border-b text-sm tabular-nums",
              row.strong ? "bg-sidebar font-semibold" : "hover:bg-accent/40"
            )}
            style={grid}
          >
            <span className={Utils.cn("flex min-w-0 items-center gap-2 py-1.5 pe-3", row.strong ? "px-5" : "ps-9")}>
              {row.color !== undefined && (
                <span className="size-2 shrink-0 rounded-sm" style={{ backgroundColor: row.color }} />
              )}
              <span className="truncate">{row.label}</span>
            </span>
            {row.cells.map((cell, index) => value(parts[index]?.label ?? "", cell, "py-1.5 pe-3 text-end"))}
            {value("total", sum(row.cells), "py-1.5 pe-5 text-end")}
          </div>
        ))}
        <div className="grid border-b-2 text-sm font-semibold tabular-nums" style={grid}>
          <span className="px-5 py-2">Total</span>
          {totals.map((cell, index) => value(parts[index]?.label ?? "", cell, "py-2 pe-3 text-end"))}
          {value("total", sum(totals), "py-2 pe-5 text-end")}
        </div>
      </div>
    </div>
  )
}
