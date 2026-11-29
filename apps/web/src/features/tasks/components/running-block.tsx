import * as ReactQuery from "@tanstack/react-query"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"

import * as Button from "@/components/ui/button"
import * as UseClock from "@/features/tasks/hooks/use-clock"
import * as UseOpenTask from "@/features/tasks/hooks/use-open-task"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import * as Prague from "@/lib/prague"
import * as Utils from "@/lib/utils"
import * as UseNow from "@/hooks/use-now"

/** The work block that runs now, with its task, the time it has run and its stop; opening the title opens the task. */
export function RunningBlock({ className }: { className?: string }) {
  const { t } = ReactI18next.useTranslation("Work")
  const now = UseNow.useNow(30_000)
  const running = ReactQuery.useQuery(Queries.workRunningOptions())
  const clock = UseClock.useClock()
  const openTask = UseOpenTask.useOpenTask()
  const block = running.data ?? null

  if (running.isPending) return null
  if (block === null)
    return (
      <span
        className={Utils.cn(
          "flex h-8 items-center gap-2 rounded-full border px-3 text-sm text-muted-foreground",
          className
        )}
      >
        <LucideReact.TimerOffIcon className="size-4" aria-hidden />
        {t("running.none")}
      </span>
    )

  return (
    <span
      role="status"
      aria-label={t("running.label")}
      className={Utils.cn(
        "flex h-8 min-w-0 items-center gap-2 rounded-full border border-primary/40 bg-accent ps-3 pe-1 text-sm",
        className
      )}
    >
      <span className="size-2 shrink-0 animate-pulse rounded-full bg-primary" aria-hidden />
      <button
        type="button"
        className="min-w-0 truncate rounded-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        onClick={() => openTask(block.task)}
      >
        {block.title}
      </button>
      <span className="shrink-0 text-muted-foreground tabular-nums">
        {Prague.duration(Math.max(0, Prague.minutesBetween(block.start, now)))}
      </span>
      <Button.Button size="xs" className="shrink-0 rounded-full" disabled={clock.busy} onClick={clock.stop}>
        <LucideReact.SquareIcon />
        {t("work.stop")}
      </Button.Button>
    </span>
  )
}
