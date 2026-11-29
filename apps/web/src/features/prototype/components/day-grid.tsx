import * as React from "react"
import * as LucideReact from "lucide-react"

import * as Items from "@/features/calendar/components/items"
import * as Grid from "@/features/calendar/lib/grid"
import type * as UsePrototypeWeek from "@/features/prototype/hooks/use-prototype-week"
import * as Week from "@/features/prototype/lib/week"
import * as Prague from "@/lib/prague"
import * as Utils from "@/lib/utils"

/* PROTOTYPE: a read-only time grid over the sample week. A task dropped on a day plans a block there. */

const firstHour = 7
const lastHour = 20
const hours = Array.from({ length: lastHour - firstHour }, (_unused, index) => firstHour + index)

interface Props {
  readonly week: UsePrototypeWeek.PrototypeWeek
  readonly days: ReadonlyArray<string>
  /** The height of one hour, in rem. */
  readonly hour?: number
  readonly header?: boolean
  /** Under each day's column, such as its load. */
  readonly footer?: (day: string) => React.ReactNode
  readonly className?: string
}

export function DayGrid({ week, days, hour = 3.5, header = true, footer, className }: Props) {
  const [hover, setHover] = React.useState<{ day: string; minute: number } | null>(null)
  const columns = Grid.dayColumns(week.events, week.blocks, days, week.now)
  const offset = (minutes: number) => `${((minutes - firstHour * 60) / 60) * hour}rem`
  const nowMinute = Grid.minuteOf(week.now)
  const dragged = week.dragging === null ? undefined : week.taskOf(week.dragging)
  const length = dragged === undefined ? 60 : Math.max(30, Week.unplanned(dragged, week.blocks, week.now))

  const minuteAt = (event: React.DragEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const remPx = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
    const raw = firstHour * 60 + ((event.clientY - box.top) / (hour * remPx)) * 60
    return Math.min(lastHour * 60 - length, Math.max(firstHour * 60, Math.round(raw / 15) * 15))
  }

  return (
    <div className={Utils.cn("flex min-h-0 flex-1 flex-col overflow-y-auto", className)}>
      <div className="sticky top-0 z-40 bg-background">
        {header && (
          <div className="flex">
            <div className="w-12 shrink-0" />
            {columns.map((column) => (
              <div
                key={column.day}
                className={Utils.cn(
                  "flex min-w-0 flex-1 items-center justify-center gap-1.5 py-1.5 text-sm",
                  Prague.weekday(column.day) >= 5 && "text-muted-foreground"
                )}
              >
                <span>{Week.dayName(column.day, { weekday: "short" })}</span>
                <span
                  className={Utils.cn(
                    "flex min-w-7 items-center justify-center rounded-full px-1.5 tabular-nums",
                    column.day === week.today && "bg-destructive font-semibold text-white"
                  )}
                >
                  {Number(column.day.slice(8))}
                </span>
              </div>
            ))}
          </div>
        )}
        <div className="flex border-b-2">
          <div className="w-12 shrink-0" />
          {columns.map((column) => (
            <div key={column.day} className="flex min-h-6 min-w-0 flex-1 flex-col gap-0.5 border-s p-0.5">
              {column.allDay.map((event) => (
                <Items.Chip
                  key={event.id}
                  item={{ kind: "event", event }}
                  color={week.colorOf(event.calendar)}
                  onOpen={() => week.select({ kind: "event", id: event.id })}
                />
              ))}
              {Week.deadlinesOn(week.tasks, column.day).map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => week.select({ kind: "task", id: task.id })}
                  className={Utils.cn(
                    "flex min-w-0 items-center gap-1 rounded-sm border px-1 py-0.5 text-start text-xs",
                    column.day <= week.today
                      ? "border-destructive/40 bg-destructive/10 text-destructive"
                      : "border-warning/40 bg-warning-soft text-warning"
                  )}
                >
                  <LucideReact.FlagIcon className="size-3 shrink-0" aria-hidden="true" />
                  <span className="truncate font-medium">{task.title}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="relative flex">
        <div className="relative w-12 shrink-0">
          {hours.map((one) => (
            <div key={one} className="relative" style={{ height: `${hour}rem` }}>
              {one !== firstHour && (
                <span className="absolute end-1.5 -top-2 text-xs text-muted-foreground tabular-nums">
                  {Week.clock(one * 60)}
                </span>
              )}
            </div>
          ))}
        </div>
        {columns.map((column) => (
          <div
            key={column.day}
            className={Utils.cn(
              "relative min-w-0 flex-1 border-s",
              Prague.weekday(column.day) >= 5 && "bg-muted/50",
              hover?.day === column.day && "bg-accent/40"
            )}
            onDragOver={(event) => {
              if (!event.dataTransfer.types.includes(Week.taskDragType)) return
              event.preventDefault()
              setHover({ day: column.day, minute: minuteAt(event) })
            }}
            onDragLeave={() => setHover(null)}
            onDrop={(event) => {
              const task = event.dataTransfer.getData(Week.taskDragType)
              if (task !== "") week.plan(task, column.day, minuteAt(event), length)
              setHover(null)
              week.setDragging(null)
            }}
          >
            {hours.map((one) => (
              <div
                key={one}
                className="border-b border-border/70"
                style={{ height: `${hour}rem` }}
                aria-hidden="true"
              />
            ))}
            {column.timed.map((placed) => {
              const style = {
                "--event-top": offset(placed.startsAt),
                "--event-height": `calc(${((placed.endsAt - placed.startsAt) / 60) * hour}rem - 2px)`,
                "--event-left": `calc(${(placed.lane / placed.lanes) * 100}% + 1px)`,
                "--event-width": `calc(${100 / placed.lanes}% - 3px)`
              } as React.CSSProperties
              const shared = { placed, style, onGrab: undefined, dimmed: false }
              if (placed.item.kind === "block") {
                const { block } = placed.item
                return (
                  <Items.BlockBlock
                    key={placed.key}
                    {...shared}
                    value={block}
                    color={week.colorOf(block.calendar)}
                    onOpen={() => week.select({ kind: "task", id: block.task })}
                  />
                )
              }
              const { event } = placed.item
              return (
                <Items.EventBlock
                  key={placed.key}
                  {...shared}
                  value={event}
                  color={week.colorOf(event.calendar)}
                  onOpen={() => week.select({ kind: "event", id: event.id })}
                />
              )
            })}
            {hover?.day === column.day && (
              <div
                className="pointer-events-none absolute inset-x-0.5 z-20 flex items-center justify-center rounded-md border-2 border-dashed border-primary bg-primary/10 text-xs font-semibold tabular-nums"
                style={{ top: offset(hover.minute), height: `${(length / 60) * hour}rem` }}
                aria-hidden="true"
              >
                {`${Week.clock(hover.minute)} – ${Week.clock(hover.minute + length)}`}
              </div>
            )}
            {column.day === week.today && (
              <div
                className="pointer-events-none absolute inset-x-0 z-20 flex h-0 items-center"
                style={{ top: offset(nowMinute) }}
                aria-hidden="true"
              >
                <span className="-ms-1 size-2 shrink-0 rounded-full bg-destructive" />
                <span className="h-0.5 flex-1 bg-destructive" />
              </div>
            )}
          </div>
        ))}
      </div>
      {footer !== undefined && (
        <div className="sticky bottom-0 z-30 flex border-t bg-background">
          <div className="w-12 shrink-0" />
          {days.map((day) => (
            <div key={day} className="min-w-0 flex-1 border-s px-1.5 py-1">
              {footer(day)}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
