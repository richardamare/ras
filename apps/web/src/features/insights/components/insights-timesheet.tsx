import * as React from "react"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"

import * as Button from "@/components/ui/button"
import * as Skeleton from "@/components/ui/skeleton"
import * as UseLabels from "@/features/insights/hooks/use-labels"
import * as UsePeriodWork from "@/features/insights/hooks/use-period-work"
import * as Hours from "@/features/insights/lib/hours"
import * as Timesheet from "@/features/insights/lib/timesheet"
import * as Work from "@/features/tasks/lib/work"
import * as Prague from "@/lib/prague"
import * as Utils from "@/lib/utils"

/**
 * The Insights as a table: work by project and task, then meetings by title, against the period's parts, with totals
 * both ways. Time still planned shows faded under the time taken.
 */
export function InsightsTimesheet({
  insights,
  calendars
}: {
  readonly insights: UseLabels.Insights
  readonly calendars: ReadonlyArray<number>
}) {
  const { t, i18n } = ReactI18next.useTranslation("Insights")
  const labels = UseLabels.useLabels()
  const [format, setFormat] = React.useState<Hours.Format>("clock")
  const [copied, setCopied] = React.useState(false)
  const { work, error } = UsePeriodWork.usePeriodWork(insights)

  if (error !== null)
    return (
      <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
        {Work.reasonOf(error) ?? t("unreachable")}
      </p>
    )
  if (work === undefined) return <Skeleton.Skeleton className="h-64 w-full" />

  const sheet = Timesheet.timesheet({ ...work, insights, calendars })

  const kind = insights.period.kind
  const today = Prague.today()
  const show = (minutes: number) => Hours.cell(minutes, format, i18n.language)
  const labelOf = (row: Timesheet.Row) => {
    if (row.kind === "project") return row.name ?? t("noProject")
    if (row.kind === "task") return row.name ?? t("unknownTask")
    if (row.kind === "meeting") return row.name || t("untitled")
    return row.kind === "meetings" ? t("timesheet.meetings") : t("timesheet.total")
  }
  const rows = Timesheet.rows(sheet).map((row) => ({ ...row, label: labelOf(row) }))
  const header = ["", ...sheet.parts.map((part) => labels.part(kind, part)), t("timesheet.total")]

  const copy = () =>
    void navigator.clipboard.writeText(Timesheet.tsv(header, rows, show)).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })

  const value = (cell: Timesheet.Cell) => (
    <>
      {show(cell.taken)}
      {cell.planned > 0 && (
        <span className="block text-xs font-normal text-muted-foreground/70 italic">+{show(cell.planned)}</span>
      )}
    </>
  )

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="me-auto text-xs text-muted-foreground">{t("timesheet.hint")}</span>
        <div className="flex rounded-md border p-0.5" role="group" aria-label={t("timesheet.format.label")}>
          {Hours.formats.map((option) => (
            <Button.Button
              key={option}
              size="sm"
              variant={option === format ? "secondary" : "ghost"}
              aria-pressed={option === format}
              onClick={() => setFormat(option)}
            >
              {t(`timesheet.format.${option}`)}
            </Button.Button>
          ))}
        </div>
        <Button.Button size="sm" variant="outline" onClick={copy}>
          {copied ? <LucideReact.CheckIcon /> : <LucideReact.CopyIcon />}
          {copied ? t("timesheet.copied") : t("timesheet.copy")}
        </Button.Button>
      </div>
      <div className="overflow-x-auto rounded-xl border bg-card">
        <table className="w-full text-sm tabular-nums" aria-label={t("view.timesheet")}>
          <thead className="border-b bg-muted/60 text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2 text-start font-medium" />
              {sheet.parts.map((part, index) => (
                <th
                  key={part.first}
                  scope="col"
                  className={Utils.cn(
                    "py-2 pe-3 text-end font-medium whitespace-nowrap first-letter:uppercase",
                    part.first <= today && today <= part.last && "font-semibold text-foreground"
                  )}
                >
                  {header[index + 1]}
                </th>
              ))}
              <th scope="col" className="py-2 pe-4 text-end font-medium">
                {t("timesheet.total")}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const strong = row.kind !== "task" && row.kind !== "meeting"
              return (
                <tr
                  key={row.key}
                  className={Utils.cn(
                    "border-b align-top last:border-b-0",
                    strong ? "bg-sidebar font-semibold" : "hover:bg-accent/40",
                    row.kind === "total" && "border-t-2"
                  )}
                >
                  <th
                    scope="row"
                    className={Utils.cn(
                      "max-w-80 truncate py-1.5 pe-3 text-start",
                      strong ? "px-4" : "ps-8 font-normal"
                    )}
                  >
                    {row.label}
                  </th>
                  {row.line.cells.map((cell, index) => (
                    <td key={sheet.parts[index]?.first} className="py-1.5 pe-3 text-end">
                      {value(cell)}
                    </td>
                  ))}
                  <td className="py-1.5 pe-4 text-end font-semibold">{value(row.line.total)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
