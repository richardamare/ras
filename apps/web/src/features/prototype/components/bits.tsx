import type * as React from "react"
import * as LucideReact from "lucide-react"

import * as Button from "@/components/ui/button"
import * as Checkbox from "@/components/ui/checkbox"
import type * as UsePrototypeWeek from "@/features/prototype/hooks/use-prototype-week"
import * as Week from "@/features/prototype/lib/week"
import * as TaskBits from "@/features/tasks/components/task-bits"
import type * as Api from "@/lib/api/generated/types.gen"
import * as Utils from "@/lib/utils"

/* PROTOTYPE: the small pieces more than one variant draws. Each variant owns its own layout. */

type Props = { readonly week: UsePrototypeWeek.PrototypeWeek }

/** A task as a card to drag onto a day: what it is, when it is due and how much time it still needs. */
export function TaskCard({
  week,
  task,
  className,
  compact = false
}: Props & { readonly task: Api.TaskSummaryEncoded; readonly className?: string; readonly compact?: boolean }) {
  const project = week.projectOf(task.project)
  const left = Week.unplanned(task, week.blocks, week.now)
  const running = week.running?.task === task.id
  const done = task.status === "done"
  return (
    <div
      draggable={!done}
      onDragStart={(event) => {
        event.dataTransfer.effectAllowed = "copy"
        event.dataTransfer.setData(Week.taskDragType, task.id)
        week.setDragging(task.id)
      }}
      onDragEnd={() => week.setDragging(null)}
      className={Utils.cn(
        "group flex min-w-0 items-start gap-2 rounded-md border border-s-4 border-s-(--space) bg-card px-2 py-1.5 text-sm",
        !done && "cursor-grab",
        done && "opacity-50",
        week.selected?.kind === "task" && week.selected.id === task.id && "ring-2 ring-ring",
        className
      )}
      style={{ "--space": week.spaceColor(task.id) } as React.CSSProperties}
    >
      <Checkbox.Checkbox
        className="mt-0.5"
        checked={done}
        onCheckedChange={() => week.toggleDone(task.id)}
        aria-label={`Done: ${task.title}`}
      />
      <button
        type="button"
        className="grid min-w-0 flex-1 gap-0.5 text-start outline-none"
        onClick={() => week.select({ kind: "task", id: task.id })}
      >
        <span className={Utils.cn("truncate font-medium", done && "line-through")}>{task.title}</span>
        {!compact && (
          <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            {project !== undefined && <span className="truncate">{project.name}</span>}
            <TaskBits.PriorityFlag priority={task.priority} />
            {task.deadline !== null && (
              <span className={Utils.cn("shrink-0", task.deadline <= week.today && !done && "text-destructive")}>
                {Week.dayName(task.deadline, { weekday: "short" })}
              </span>
            )}
            {task.assignee !== "owner" && <span className="shrink-0">@{task.assignee}</span>}
          </span>
        )}
      </button>
      <span className="flex shrink-0 items-center gap-1">
        {left > 0 && !done && <span className="text-xs text-muted-foreground tabular-nums">{Week.span(left)}</span>}
        {!done && task.assignee === "owner" && (
          <Button.Button
            size="icon-xs"
            variant={running ? "default" : "ghost"}
            aria-label={running ? `Stop: ${task.title}` : `Start: ${task.title}`}
            onClick={() => (running ? week.stop() : week.start(task.id))}
          >
            {running ? <LucideReact.SquareIcon /> : <LucideReact.PlayIcon />}
          </Button.Button>
        )}
      </span>
    </div>
  )
}

/** The running block as a pill: what is being worked on, for how long, and a stop. */
export function RunningPill({ week, className }: Props & { readonly className?: string }) {
  const block = week.running
  if (block === undefined)
    return (
      <span
        className={Utils.cn(
          "flex h-8 items-center gap-2 rounded-full border px-3 text-sm text-muted-foreground",
          className
        )}
      >
        <LucideReact.TimerOffIcon className="size-4" aria-hidden="true" />
        Nothing running
      </span>
    )
  return (
    <span
      className={Utils.cn(
        "flex h-8 min-w-0 items-center gap-2 rounded-full border border-primary/40 bg-accent ps-3 pe-1 text-sm",
        className
      )}
    >
      <span className="size-2 shrink-0 animate-pulse rounded-full bg-primary" aria-hidden="true" />
      <button
        type="button"
        className="min-w-0 truncate font-medium"
        onClick={() => week.select({ kind: "task", id: block.task })}
      >
        {week.taskOf(block.task)?.title}
      </button>
      <span className="shrink-0 tabular-nums text-muted-foreground">{week.elapsed(block.start)}</span>
      <Button.Button size="xs" className="rounded-full" onClick={week.stop}>
        <LucideReact.SquareIcon />
        Stop
      </Button.Button>
    </span>
  )
}

/** A day's eight hours as a bar: meetings, then work blocks, then what is free. */
export function LoadBar({ week, day, className }: Props & { readonly day: string; readonly className?: string }) {
  const { meetings, work } = Week.load(week.events, week.blocks, day, week.now)
  const share = (minutes: number) => `${Math.min(100, (minutes / Week.workDay.capacity) * 100)}%`
  return (
    <span
      className={Utils.cn("flex h-1.5 overflow-hidden rounded-full bg-muted", className)}
      title={`${Week.span(meetings)} meetings, ${Week.span(work)} work`}
    >
      <span className="bg-muted-foreground/50" style={{ width: share(meetings) }} />
      <span className="bg-primary" style={{ width: share(work) }} />
    </span>
  )
}

export function LoadText({ week, day }: Props & { readonly day: string }) {
  const { meetings, work, free } = Week.load(week.events, week.blocks, day, week.now)
  return (
    <span className="text-xs text-muted-foreground tabular-nums">
      {Week.span(work)} work · {Week.span(meetings)} mtg ·{" "}
      <span className="text-foreground">{Week.span(free)} free</span>
    </span>
  )
}

export function FreeText({ week, day }: Props & { readonly day: string }) {
  const { free } = Week.load(week.events, week.blocks, day, week.now)
  return <span className="text-xs text-muted-foreground tabular-nums">{Week.span(free)} free</span>
}

export function SectionTitle({ children, count }: { readonly children: React.ReactNode; readonly count?: number }) {
  return (
    <h3 className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
      {children}
      {count !== undefined && <span className="rounded-full bg-muted px-1.5 tabular-nums">{count}</span>}
    </h3>
  )
}

/** An invitation still waiting for an answer. */
export function InvitationRow({ week, event }: Props & { readonly event: Api.EventEncoded }) {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-md border bg-card px-2 py-1.5 text-sm">
      <LucideReact.MailQuestionIcon className="size-4 shrink-0 text-warning" aria-hidden="true" />
      <button
        type="button"
        className="grid min-w-0 flex-1 text-start"
        onClick={() => week.select({ kind: "event", id: event.id })}
      >
        <span className="truncate font-medium">{event.title}</span>
        <span className="text-xs text-muted-foreground">
          {Week.dayName(event.start.slice(0, 10), { weekday: "short" })} {event.start.slice(11)}
        </span>
      </button>
      <Button.Button size="xs" variant="outline">
        Accept
      </Button.Button>
    </div>
  )
}

/** A task's estimate as a bar: spent in green, planned in the accent, and the rest still to find, striped. */
export function TimeBar({
  week,
  task,
  className
}: Props & { readonly task: Api.TaskSummaryEncoded; readonly className?: string }) {
  const spent = Week.spent(week.blocks, task.id, week.now)
  const planned = Week.planned(week.blocks, task.id, week.now)
  const left = task.status === "done" ? 0 : Week.unplanned(task, week.blocks, week.now)
  const whole = Math.max(1, spent + planned + left)
  const width = (minutes: number) => `${(minutes / whole) * 100}%`
  return (
    <span
      className={Utils.cn("flex h-1.5 overflow-hidden rounded-full bg-muted", className)}
      title={`${Week.span(spent)} spent · ${Week.span(planned)} planned · ${Week.span(left)} to find`}
    >
      <span className="bg-success" style={{ width: width(spent) }} />
      <span className="bg-primary/60" style={{ width: width(planned) }} />
      <span
        className="bg-[repeating-linear-gradient(135deg,var(--warning)_0_3px,transparent_3px_6px)] opacity-60"
        style={{ width: width(left) }}
      />
    </span>
  )
}

/** When the task is next in the calendar, or how much time it still needs there. */
export function NextText({ week, task }: Props & { readonly task: Api.TaskSummaryEncoded }) {
  if (task.status === "done") return <span className="text-xs text-muted-foreground">Done</span>
  if (task.assignee !== "owner") return <span className="text-xs text-muted-foreground">@{task.assignee}</span>
  const next = Week.nextBlock(week.blocks, task.id, week.now)
  if (next?.state === "running")
    return <span className="text-xs font-medium text-primary">Running since {next.start.slice(11)}</span>
  if (next !== undefined)
    return (
      <span className="text-xs tabular-nums">
        {Week.dayName(next.start.slice(0, 10), { weekday: "short", day: "numeric" })} {next.start.slice(11)}
        {next.state === "draft" && <span className="text-muted-foreground"> · draft</span>}
      </span>
    )
  const left = Week.unplanned(task, week.blocks, week.now)
  return left === 0 ? (
    <span className="text-xs text-muted-foreground">Fully planned</span>
  ) : (
    <span className="text-xs text-warning">Not planned · {Week.span(left)}</span>
  )
}
