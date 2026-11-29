import * as React from "react"
import * as LucideReact from "lucide-react"

import * as Button from "@/components/ui/button"
import * as Checkbox from "@/components/ui/checkbox"
import * as Input from "@/components/ui/input"
import * as Bits from "@/features/prototype/components/bits"
import type * as Rail from "@/features/prototype/components/rail"
import * as PageFrame from "@/features/prototype/components/page-frame"
import type * as UsePrototypeWeek from "@/features/prototype/hooks/use-prototype-week"
import * as Week from "@/features/prototype/lib/week"
import * as TaskBits from "@/features/tasks/components/task-bits"
import type * as Api from "@/lib/api/generated/types.gen"
import * as Utils from "@/lib/utils"

/*
 * PROTOTYPE, the Tasks page. One list of rows, grouped by project, by status or by deadline. Every row says where
 * the task stands in the calendar: its time as a bar and its next block, or how much time it still needs there.
 */

type Props = { readonly week: UsePrototypeWeek.PrototypeWeek; readonly nav: Rail.Nav }
type Task = Api.TaskSummaryEncoded

const scopes = ["Open", "Mine", "Agents", "Done"] as const
const groupings = ["Project", "Status", "Deadline"] as const

const deadlineGroup = (task: Task, today: string, weekEnd: string) => {
  if (task.deadline === null) return "No deadline"
  if (task.deadline < today) return "Overdue"
  if (task.deadline === today) return "Today"
  return task.deadline <= weekEnd ? "This week" : "Later"
}

function Row({ week, task }: { readonly week: UsePrototypeWeek.PrototypeWeek; readonly task: Task }) {
  const selected = week.selected?.kind === "task" && week.selected.id === task.id
  return (
    <li
      className={Utils.cn(
        "grid grid-cols-[1.5rem_minmax(0,1fr)_7rem_6.5rem_9rem_9rem] items-center gap-3 border-b px-4 py-2 text-sm hover:bg-accent/50",
        selected && "bg-accent"
      )}
    >
      <Checkbox.Checkbox
        checked={task.status === "done"}
        onCheckedChange={() => week.toggleDone(task.id)}
        aria-label={`Done: ${task.title}`}
      />
      <button
        type="button"
        className="flex min-w-0 items-center gap-2 text-start"
        onClick={() => week.select({ kind: "task", id: task.id })}
      >
        <span className={Utils.cn("truncate font-medium", task.status === "done" && "line-through opacity-60")}>
          {task.title}
        </span>
        <TaskBits.PriorityFlag priority={task.priority} />
      </button>
      <span>
        <TaskBits.StatusBadge status={task.status} />
      </span>
      <span
        className={Utils.cn(
          "text-xs tabular-nums",
          task.deadline !== null && task.deadline <= week.today && task.status !== "done"
            ? "text-destructive"
            : "text-muted-foreground"
        )}
      >
        {task.deadline === null
          ? "—"
          : Week.dayName(task.deadline, { weekday: "short", day: "numeric", month: "short" })}
      </span>
      <span className="grid gap-1">
        <Bits.TimeBar week={week} task={task} />
        <span className="text-xs text-muted-foreground tabular-nums">
          {Week.span(Week.spent(week.blocks, task.id, week.now))} of {Week.span(task.estimate ?? 60)}
        </span>
      </span>
      <Bits.NextText week={week} task={task} />
    </li>
  )
}

export function TasksList({ week, nav }: Props) {
  const [scope, setScope] = React.useState<(typeof scopes)[number]>("Open")
  const [grouping, setGrouping] = React.useState<(typeof groupings)[number]>("Project")
  const [space, setSpace] = React.useState<string | null>(null)
  const [search, setSearch] = React.useState("")
  const weekEnd = week.days[6] ?? week.today

  const rows = week.tasks.filter(
    (task) =>
      (scope === "Open" && task.status !== "done") ||
      (scope === "Mine" && task.status !== "done" && task.assignee === "owner") ||
      (scope === "Agents" && task.status !== "done" && task.assignee !== "owner") ||
      (scope === "Done" && task.status === "done")
  )
  const shown = rows.filter(
    (task) =>
      (space === null || task.space === space) &&
      (search.trim() === "" || task.title.toLowerCase().includes(search.trim().toLowerCase()))
  )

  const keyOf = (task: Task) =>
    grouping === "Project"
      ? (week.projectOf(task.project)?.name ?? "No project")
      : grouping === "Status"
        ? task.status
        : deadlineGroup(task, week.today, weekEnd)
  const order =
    grouping === "Deadline"
      ? ["Overdue", "Today", "This week", "Later", "No deadline"]
      : grouping === "Status"
        ? ["inbox", "todo", "in_progress", "blocked", "review", "done"]
        : [...week.projects.map((project) => project.name), "No project"]
  const groups = order
    .map((key) => ({ key, tasks: shown.filter((task) => keyOf(task) === key) }))
    .filter((group) => group.tasks.length > 0)

  return (
    <PageFrame.PageFrame
      week={week}
      nav={nav}
      title="Tasks"
      toolbar={
        <div className="flex rounded-md border p-0.5">
          {scopes.map((one) => (
            <Button.Button
              key={one}
              size="sm"
              variant={one === scope ? "secondary" : "ghost"}
              onClick={() => setScope(one)}
            >
              {one}
            </Button.Button>
          ))}
        </div>
      }
    >
      <div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-4 py-2">
        <div className="relative">
          <LucideReact.SearchIcon className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input.Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Find a task"
            className="h-8 w-56 ps-8"
          />
        </div>
        <Button.Button size="sm" variant={space === null ? "secondary" : "ghost"} onClick={() => setSpace(null)}>
          All spaces
        </Button.Button>
        {week.spaces.map((one) => (
          <Button.Button
            key={one.id}
            size="sm"
            variant={space === one.id ? "secondary" : "ghost"}
            onClick={() => setSpace(one.id)}
          >
            <span className="size-2 rounded-full" style={{ backgroundColor: one.color }} />
            {one.name}
          </Button.Button>
        ))}
        <span className="ms-auto flex items-center gap-1 text-xs text-muted-foreground">
          Group by
          {groupings.map((one) => (
            <Button.Button
              key={one}
              size="xs"
              variant={one === grouping ? "secondary" : "ghost"}
              onClick={() => setGrouping(one)}
            >
              {one}
            </Button.Button>
          ))}
        </span>
      </div>
      <div className="grid shrink-0 grid-cols-[1.5rem_minmax(0,1fr)_7rem_6.5rem_9rem_9rem] gap-3 border-b bg-muted/50 px-4 py-1.5 text-xs font-medium text-muted-foreground">
        <span />
        <span>Task</span>
        <span>Status</span>
        <span>Deadline</span>
        <span>Time</span>
        <span>In the calendar</span>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {groups.map((group) => {
          const left = group.tasks.reduce(
            (sum, task) => sum + (task.status === "done" ? 0 : Week.unplanned(task, week.blocks, week.now)),
            0
          )
          return (
            <section key={group.key}>
              <h2 className="sticky top-0 z-10 flex items-center gap-2 border-b bg-background px-4 py-1.5 text-xs font-semibold">
                <span className="first-letter:uppercase">{group.key.replace("_", " ")}</span>
                <span className="rounded-full bg-muted px-1.5 text-muted-foreground tabular-nums">
                  {group.tasks.length}
                </span>
                {left > 0 && <span className="font-normal text-warning">{Week.span(left)} not in the calendar</span>}
              </h2>
              <ul>
                {group.tasks.map((task) => (
                  <Row key={task.id} week={week} task={task} />
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </PageFrame.PageFrame>
  )
}
