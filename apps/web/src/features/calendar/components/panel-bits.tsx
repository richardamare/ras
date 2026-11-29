import type * as React from "react"
import * as ReactQuery from "@tanstack/react-query"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"
import * as Sonner from "sonner"

import * as Button from "@/components/ui/button"
import * as Pointer from "@/features/calendar/lib/pointer"
import * as Completion from "@/features/tasks/components/completion"
import * as TaskBits from "@/features/tasks/components/task-bits"
import * as UseDayLabel from "@/features/tasks/hooks/use-day-label"
import * as UseTaskCompletion from "@/features/tasks/hooks/use-task-completion"
import * as Work from "@/features/tasks/lib/work"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"
import * as Utils from "@/lib/utils"

export function SectionTitle({ children, count }: { children: React.ReactNode; count: number }) {
  return (
    <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
      {children}
      <span className="rounded-full bg-muted px-1.5 tabular-nums">{count}</span>
    </h3>
  )
}

/** A task to drag onto the grid: what it is, its project, when it is due and the time it still needs. */
export function TaskCard({
  task,
  project,
  remaining,
  onOpen
}: {
  task: Api.TaskSummaryEncoded
  project: string | undefined
  remaining: number | undefined
  onOpen: () => void
}) {
  const { t } = ReactI18next.useTranslation("Calendar")
  const phase = UseTaskCompletion.useTaskCompletion().phaseOf(task.id)
  return (
    <li
      draggable
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "copy"
        event.dataTransfer.setData(Pointer.taskDragType, task.id)
      }}
      data-task={task.id}
      className={Utils.cn(
        "flex cursor-grab items-start gap-2 rounded-md border bg-card px-2 py-1.5 text-sm",
        phase !== undefined && Completion.rowClass[phase]
      )}
    >
      <span className="mt-0.5 flex">
        <Completion.DoneCheckbox task={task} />
      </span>
      <button type="button" className="grid min-w-0 flex-1 gap-0.5 text-start outline-none" onClick={onOpen}>
        <span className="truncate font-medium">{task.title}</span>
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          {project !== undefined && <span className="truncate">{project}</span>}
          <TaskBits.PriorityFlag priority={task.priority} />
          {task.deadline !== null && <TaskBits.Due task={task} className="shrink-0" />}
        </span>
      </button>
      {remaining !== undefined && (
        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
          {t("panel.remaining", { time: Prague.duration(remaining) })}
        </span>
      )}
    </li>
  )
}

/** An invitation still to answer, accepted in one click. */
export function InvitationRow({ event, onOpen }: { event: Api.EventEncoded; onOpen: () => void }) {
  const { t } = ReactI18next.useTranslation("Calendar")
  const client = ReactQuery.useQueryClient()
  const day = UseDayLabel.useDayLabel()
  const settle = {
    onSuccess: () => client.invalidateQueries(),
    onError: (error: unknown) => Sonner.toast.error(Work.reasonOf(error) ?? t("failed"))
  }
  const reply = ReactQuery.useMutation({ ...Queries.calendarReplyToEventMutation(), ...settle })
  return (
    <li className="flex min-w-0 items-center gap-2 rounded-md border bg-card px-2 py-1.5 text-sm">
      <LucideReact.MailQuestionIcon className="size-4 shrink-0 text-warning" aria-hidden="true" />
      <button type="button" className="grid min-w-0 flex-1 text-start outline-none" onClick={onOpen}>
        <span className="truncate font-medium">{event.title || t("untitled")}</span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {day(event.start.slice(0, 10))}
          {!event.allDay && ` ${event.start.slice(11)}`}
        </span>
      </button>
      <Button.Button
        size="xs"
        variant="outline"
        disabled={reply.isPending}
        aria-label={`${t("reply.accept")}: ${event.title || t("untitled")}`}
        onClick={() => reply.mutate({ path: { id: event.id }, body: { reply: "accept" } })}
      >
        {t("reply.accept")}
      </Button.Button>
    </li>
  )
}
