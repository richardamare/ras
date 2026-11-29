import type * as React from "react"
import * as ReactQuery from "@tanstack/react-query"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"

import * as UseLabels from "@/features/insights/hooks/use-labels"
import * as Hours from "@/features/insights/lib/hours"
import * as LooseEnds from "@/features/insights/lib/loose-ends"
import * as TaskTime from "@/features/tasks/lib/time"
import * as UseOpenTask from "@/features/tasks/hooks/use-open-task"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import * as Prague from "@/lib/prague"
import * as Utils from "@/lib/utils"

function Group({
  icon: Icon,
  title,
  hint,
  count,
  children
}: {
  readonly icon: LucideReact.LucideIcon
  readonly title: string
  readonly hint?: string
  readonly count: number
  readonly children: React.ReactNode
}) {
  return (
    <li className="flex flex-col gap-1">
      <span className={Utils.cn("flex items-center gap-2 text-sm", count === 0 && "text-muted-foreground")}>
        <Icon className={Utils.cn("size-4 shrink-0", count > 0 && "text-warning")} />
        <span className="font-semibold tabular-nums">{count}</span>
        {title}
      </span>
      {count > 0 && (
        <div className="flex flex-col gap-0.5 ps-6">
          {hint !== undefined && <p className="text-xs text-muted-foreground">{hint}</p>}
          <ul className="flex flex-col gap-0.5">{children}</ul>
        </div>
      )}
    </li>
  )
}

function Item({
  name,
  detail,
  onOpen
}: {
  readonly name: string
  readonly detail: string
  readonly onOpen?: () => void
}) {
  return (
    <li className="flex flex-wrap items-baseline gap-x-3 text-sm">
      {onOpen === undefined ? (
        <span className="font-medium">{name}</span>
      ) : (
        <button type="button" className="text-start font-medium hover:underline" onClick={onOpen}>
          {name}
        </button>
      )}
      <span className="text-muted-foreground tabular-nums">{detail}</span>
    </li>
  )
}

/** What the owner still has to tie up: the period's unanswered invitations and drafts, and the open tasks gone astray. */
export function InsightsLooseEnds({ insights }: { readonly insights: UseLabels.Insights }) {
  const { t, i18n } = ReactI18next.useTranslation("Insights")
  const labels = UseLabels.useLabels()
  const openTask = UseOpenTask.useOpenTask()
  const tasks = ReactQuery.useQuery(Queries.workTasksOptions())
  const blocks = ReactQuery.useQuery(Queries.workBlocksOptions({ query: TaskTime.span }))
  const overdue = LooseEnds.overdue(tasks.data ?? [], Prague.today())
  const over = LooseEnds.overEstimate(tasks.data ?? [], blocks.data ?? [])
  const deadline = (day: string) => Prague.dayLabel(day, i18n.language, { day: "numeric", month: "numeric" })

  return (
    <ul className="flex flex-col gap-3">
      <Group
        icon={LucideReact.MailQuestionIcon}
        title={t("looseEnds.unanswered.title")}
        hint={t("looseEnds.unanswered.hint")}
        count={insights.unanswered.length}
      >
        {insights.unanswered.map((event) => (
          <Item key={event.event} name={event.title || t("untitled")} detail={labels.when(event)} />
        ))}
      </Group>
      <Group
        icon={LucideReact.SquareDashedIcon}
        title={t("looseEnds.drafts.title")}
        hint={t("looseEnds.drafts.hint")}
        count={insights.unconfirmed.drafts.length}
      >
        {insights.unconfirmed.drafts.map((event) => (
          <Item key={event.event} name={event.title || t("untitled")} detail={labels.when(event)} />
        ))}
      </Group>
      <Group icon={LucideReact.FlagIcon} title={t("looseEnds.overdue.title")} count={overdue.length}>
        {overdue.map((task) => (
          <Item
            key={task.id}
            name={task.title}
            detail={t("looseEnds.overdue.deadline", { date: deadline(task.deadline ?? "") })}
            onOpen={() => openTask(task.id)}
          />
        ))}
      </Group>
      <Group icon={LucideReact.HourglassIcon} title={t("looseEnds.overEstimate.title")} count={over.length}>
        {over.map(({ task, spent }) => (
          <Item
            key={task.id}
            name={task.title}
            detail={t("looseEnds.overEstimate.spent", {
              spent: Hours.clock(spent),
              estimate: Hours.clock(task.estimate ?? 0)
            })}
            onOpen={() => openTask(task.id)}
          />
        ))}
      </Group>
    </ul>
  )
}
