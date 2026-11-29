import type * as React from "react"
import * as LucideReact from "lucide-react"

import * as Button from "@/components/ui/button"
import type * as UsePrototypeWeek from "@/features/prototype/hooks/use-prototype-week"
import * as Week from "@/features/prototype/lib/week"
import * as TaskBits from "@/features/tasks/components/task-bits"
import * as Utils from "@/lib/utils"

/* PROTOTYPE: the selected task or event, as each variant shows it wherever its detail goes. */

type Props = { readonly week: UsePrototypeWeek.PrototypeWeek }

function Row({ label, children }: { readonly label: string; readonly children: React.ReactNode }) {
  return (
    <div className="flex items-baseline gap-3 text-sm">
      <span className="w-20 shrink-0 text-xs text-muted-foreground">{label}</span>
      <span className="min-w-0 flex-1">{children}</span>
    </div>
  )
}

function TaskDetail({ week, id }: Props & { readonly id: string }) {
  const task = week.taskOf(id)
  if (task === undefined) return null
  const project = week.projectOf(task.project)
  const estimate = task.estimate ?? 60
  const spent = Week.spent(week.blocks, id, week.now)
  const planned = Week.planned(week.blocks, id, week.now)
  const blocks = week.blocks.filter((block) => block.task === id).toSorted((a, b) => a.start.localeCompare(b.start))
  const running = week.running?.task === id
  const share = (minutes: number) => `${Math.min(100, (minutes / Math.max(estimate, spent + planned)) * 100)}%`
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-2">
        <h2 className="text-base leading-snug font-semibold">{task.title}</h2>
        <div className="flex flex-wrap items-center gap-2">
          <TaskBits.StatusBadge status={task.status} />
          <TaskBits.PriorityFlag priority={task.priority} withLabel />
        </div>
      </div>
      <div className="flex gap-2">
        {task.assignee === "owner" ? (
          <Button.Button size="sm" onClick={() => (running ? week.stop() : week.start(id))}>
            {running ? <LucideReact.SquareIcon /> : <LucideReact.PlayIcon />}
            {running ? "Stop work" : "Start work"}
          </Button.Button>
        ) : (
          <Button.Button size="sm">
            <LucideReact.CheckIcon />
            Approve
          </Button.Button>
        )}
        <Button.Button size="sm" variant="outline" onClick={() => week.toggleDone(id)}>
          {task.status === "done" ? "Reopen" : "Mark done"}
        </Button.Button>
      </div>
      <div className="grid gap-2">
        <Row label="Project">{project?.name ?? "—"}</Row>
        <Row label="Deadline">
          {task.deadline === null
            ? "—"
            : Week.dayName(task.deadline, { weekday: "long", day: "numeric", month: "long" })}
        </Row>
        <Row label="Assignee">{task.assignee === "owner" ? "You" : `@${task.assignee}`}</Row>
      </div>
      <div className="grid gap-1.5">
        <div className="flex h-2 overflow-hidden rounded-full bg-muted">
          <span className="bg-success" style={{ width: share(spent) }} />
          <span className="bg-primary/50" style={{ width: share(planned) }} />
        </div>
        <p className="text-xs text-muted-foreground tabular-nums">
          {Week.span(spent)} spent · {Week.span(planned)} planned · {Week.span(estimate)} estimated
        </p>
      </div>
      <div className="grid gap-1.5">
        <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Work blocks</h3>
        {blocks.length === 0 ? (
          <p className="text-sm text-muted-foreground">None yet. Drag the task onto a day to plan one.</p>
        ) : (
          <ul className="grid gap-1">
            {blocks.map((block) => (
              <li key={block.id} className="flex items-center gap-2 text-sm tabular-nums">
                <LucideReact.TimerIcon
                  className={Utils.cn("size-3.5", block.state === "running" ? "text-primary" : "text-muted-foreground")}
                  aria-hidden="true"
                />
                <span className="w-9">{Week.dayName(block.start.slice(0, 10), { weekday: "short" })}</span>
                <span>
                  {block.start.slice(11)}–{block.end === null ? "now" : block.end.slice(11)}
                </span>
                <span className="ms-auto text-xs text-muted-foreground">{block.state}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

function EventDetail({ week, id }: Props & { readonly id: string }) {
  const event = week.events.find((one) => one.id === id)
  if (event === undefined) return null
  const calendar = week.calendars.find((one) => one.id === event.calendar)
  return (
    <div className="flex flex-col gap-4">
      <h2 className="text-base leading-snug font-semibold">{event.title}</h2>
      {event.rsvp === "needsAction" && (
        <div className="flex gap-2">
          <Button.Button size="sm">Accept</Button.Button>
          <Button.Button size="sm" variant="outline">
            Tentative
          </Button.Button>
          <Button.Button size="sm" variant="outline">
            Decline
          </Button.Button>
        </div>
      )}
      <div className="grid gap-2">
        <Row label="When">
          {Week.dayName(event.start.slice(0, 10), { weekday: "long", day: "numeric", month: "long" })}
          {!event.allDay && `, ${event.start.slice(11)}–${event.end.slice(11)}`}
        </Row>
        <Row label="Calendar">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full" style={{ backgroundColor: week.colorOf(event.calendar) }} />
            {calendar?.name}
          </span>
        </Row>
        {event.location !== null && <Row label="Where">{event.location}</Row>}
        {event.attendees.length > 0 && (
          <Row label="People">{event.attendees.map((attendee) => attendee.name).join(", ")}</Row>
        )}
        {event.notes !== null && <Row label="Notes">{event.notes}</Row>}
      </div>
      <Button.Button size="sm" variant="outline" className="self-start">
        <LucideReact.ListPlusIcon />
        Make a task from this
      </Button.Button>
    </div>
  )
}

export function ItemDetail({ week }: Props) {
  if (week.selected === null) return null
  return week.selected.kind === "task" ? (
    <TaskDetail week={week} id={week.selected.id} />
  ) : (
    <EventDetail week={week} id={week.selected.id} />
  )
}
