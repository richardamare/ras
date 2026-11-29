import * as ReactI18next from "react-i18next"

import * as UseDayLabel from "@/features/tasks/hooks/use-day-label"
import * as Time from "@/features/tasks/lib/time"
import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"
import * as Utils from "@/lib/utils"

type Props = {
  task: Pick<Api.TaskSummaryEncoded, "status" | "estimate">
  blocks: ReadonlyArray<Api.BlockEncoded>
  now: string
}

/** The estimate as a bar: time spent, time planned, and the remaining time striped; with it, spent of estimate. */
export function TimeBar({ task, blocks, now }: Props) {
  const { t } = ReactI18next.useTranslation("Work")
  const spent = Time.spent(blocks, now)
  if (task.estimate === null)
    return (
      <span className="text-xs text-muted-foreground tabular-nums">
        {spent === 0 ? "—" : t("time.spent", { spent: Prague.duration(spent) })}
      </span>
    )
  const planned = Time.planned(blocks, now)
  const left = task.status === "done" ? 0 : (Time.remaining(task.estimate, blocks, now) ?? 0)
  const whole = Math.max(1, spent + planned + left)
  const width = (minutes: number) => `${(minutes / whole) * 100}%`
  const parts = {
    spent: Prague.duration(spent),
    planned: Prague.duration(planned),
    left: Prague.duration(left)
  }
  return (
    <span className="grid gap-1">
      <span
        role="img"
        aria-label={t("time.bar", parts)}
        title={t("time.bar", parts)}
        className="flex h-1.5 overflow-hidden rounded-full bg-muted"
      >
        <span className="bg-success" style={{ width: width(spent) }} />
        <span className="bg-primary/60" style={{ width: width(planned) }} />
        <span
          className="bg-[repeating-linear-gradient(135deg,var(--warning)_0_3px,transparent_3px_6px)] opacity-60"
          style={{ width: width(left) }}
        />
      </span>
      <span className="text-xs text-muted-foreground tabular-nums">
        {t("time.ofEstimate", { spent: parts.spent, estimate: Prague.duration(task.estimate) })}
      </span>
    </span>
  )
}

/** When the task's next block starts, or else the time it still needs in the calendar. */
export function NextBlock({ task, blocks, now }: Props) {
  const { t } = ReactI18next.useTranslation("Work")
  const dayLabel = UseDayLabel.useDayLabel()
  if (task.status === "done") return <span className="text-xs text-muted-foreground">—</span>
  const next = Time.nextBlock(blocks)
  if (next?.state === "running")
    return <span className="text-xs font-medium text-primary">{t("next.running", { time: next.start.slice(11) })}</span>
  if (next !== undefined)
    return (
      <span className="text-xs tabular-nums">
        {dayLabel(next.start.slice(0, 10))} {next.start.slice(11)}
        {next.state === "draft" && <span className="text-muted-foreground"> · {t("next.draft")}</span>}
      </span>
    )
  const left = Time.remaining(task.estimate, blocks, now)
  if (left === undefined) return <span className="text-xs text-muted-foreground">{t("next.noEstimate")}</span>
  return (
    <span className={Utils.cn("text-xs tabular-nums", left === 0 ? "text-muted-foreground" : "text-warning")}>
      {left === 0 ? t("next.covered") : t("next.needs", { time: Prague.duration(left) })}
    </span>
  )
}
