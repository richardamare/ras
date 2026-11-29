import * as ReactQuery from "@tanstack/react-query"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"

import * as PageHeader from "@/components/page-header"
import * as Truncated from "@/components/truncated"
import * as Input from "@/components/ui/input"
import * as Select from "@/components/ui/select"
import * as Skeleton from "@/components/ui/skeleton"
import * as Completion from "@/features/tasks/components/completion"
import * as NewTask from "@/features/tasks/components/new-task-dialog"
import * as ProjectHeading from "@/features/tasks/components/project-heading"
import * as TaskBits from "@/features/tasks/components/task-bits"
import * as TaskPanel from "@/features/tasks/components/task-panel"
import * as TaskTime from "@/features/tasks/components/task-time"
import * as WorkActions from "@/features/tasks/components/work-actions"
import * as UseListParams from "@/features/tasks/hooks/use-list-params"
import * as UseOpenTask from "@/features/tasks/hooks/use-open-task"
import * as UseTaskCompletion from "@/features/tasks/hooks/use-task-completion"
import * as UseTaskParams from "@/features/tasks/hooks/use-task-params"
import * as Groups from "@/features/tasks/lib/groups"
import * as Time from "@/features/tasks/lib/time"
import * as UseNow from "@/hooks/use-now"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"
import * as Utils from "@/lib/utils"

const columns = "grid grid-cols-[1.5rem_minmax(0,1fr)_7rem_6.5rem_9rem_9rem_1.75rem] items-center gap-3 px-4"

function Row({
  task,
  blocks,
  now,
  selected
}: {
  task: Api.TaskSummaryEncoded
  blocks: ReadonlyArray<Api.BlockEncoded>
  now: string
  selected: boolean
}) {
  const openTask = UseOpenTask.useOpenTask()
  const completion = UseTaskCompletion.useTaskCompletion()
  const phase = completion.phaseOf(task.id)
  return (
    <li
      className={Utils.cn(
        columns,
        "cursor-pointer border-b py-2 text-sm last:border-b-0 hover:bg-accent/50",
        selected && "bg-accent",
        phase !== undefined && Completion.rowClass[phase]
      )}
      onClick={() => openTask(task.id)}
    >
      <Completion.DoneCheckbox task={task} />
      <button
        type="button"
        aria-current={selected || undefined}
        className="flex min-w-0 items-center gap-2 rounded-sm text-start font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
      >
        <Truncated.Truncated text={task.title} />
        <TaskBits.PriorityFlag priority={task.priority} />
        {task.assignee !== "owner" && (
          <span className="shrink-0 text-xs font-normal text-muted-foreground">
            <TaskBits.Assignee assignee={task.assignee} />
          </span>
        )}
      </button>
      <span>
        <TaskBits.StatusBadge status={task.status} />
      </span>
      <TaskBits.Due task={task} className="text-xs" />
      <TaskTime.TimeBar task={task} blocks={blocks} now={now} />
      <TaskTime.NextBlock task={task} blocks={blocks} now={now} />
      <WorkActions.TaskMenu task={task} />
    </li>
  )
}

/** Every task in one list, grouped by project, status or deadline, each row with its time in the calendar. */
export function TasksPage() {
  const { t } = ReactI18next.useTranslation("Work")
  const now = UseNow.useNow(30_000)
  const tasks = ReactQuery.useQuery(Queries.workTasksOptions())
  const projects = ReactQuery.useQuery(Queries.workProjectsOptions())
  const spaces = ReactQuery.useQuery(Queries.workSpacesOptions())
  const blocks = ReactQuery.useQuery(Queries.workBlocksOptions({ query: Time.span }))
  const [{ q: search, group: grouping, show }, setList] = UseListParams.useListParams()
  const [{ task: selected }] = UseTaskParams.useTaskParams()

  const projectsById = new Map((projects.data ?? []).map((one) => [one.id, one]))
  const blocksByTask = Map.groupBy(blocks.data ?? [], (block) => block.task)
  const blocksOf = (task: string) => blocksByTask.get(task) ?? []
  const term = search.trim().toLowerCase()
  const shown = (tasks.data ?? []).filter(
    (task) => (show === "all" || task.status !== "done") && (term === "" || task.title.toLowerCase().includes(term))
  )
  const groups = Groups.group(shown, grouping, projects.data ?? [], Prague.today())

  const label = (key: string) =>
    grouping === "status"
      ? t(`status.${key as Api.TaskSummaryEncoded["status"]}`)
      : grouping === "deadline"
        ? t(`deadline.${key as Groups.Deadline}`)
        : (projectsById.get(key)?.name ?? t("newTask.noProject"))

  return (
    <div className="flex min-h-0 flex-1 gap-4">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-4">
        <PageHeader.PageHeader title={t("tasks.title")}>
          <div className="relative">
            <LucideReact.SearchIcon className="pointer-events-none absolute start-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input.Input
              type="search"
              value={search}
              onChange={(event) => void setList({ q: event.target.value === "" ? null : event.target.value })}
              placeholder={t("tasks.search")}
              aria-label={t("tasks.search")}
              className="w-56 ps-8"
            />
          </div>
          <Select.Select value={show} onValueChange={(value) => void setList({ show: value as typeof show })}>
            <Select.SelectTrigger aria-label={t("tasks.show")} className="min-w-28">
              <Select.SelectValue />
            </Select.SelectTrigger>
            <Select.SelectContent>
              <Select.SelectItem value="open">{t("tasks.open")}</Select.SelectItem>
              <Select.SelectItem value="all">{t("tasks.all")}</Select.SelectItem>
            </Select.SelectContent>
          </Select.Select>
          <Select.Select value={grouping} onValueChange={(value) => void setList({ group: value as Groups.Grouping })}>
            <Select.SelectTrigger aria-label={t("tasks.groupBy")} className="min-w-36">
              <Select.SelectValue />
            </Select.SelectTrigger>
            <Select.SelectContent>
              {Groups.groupings.map((one) => (
                <Select.SelectItem key={one} value={one}>
                  {t(`tasks.grouping.${one}`)}
                </Select.SelectItem>
              ))}
            </Select.SelectContent>
          </Select.Select>
          <NewTask.NewTaskButton />
        </PageHeader.PageHeader>
        {tasks.isPending ? (
          <Skeleton.Skeleton className="h-64 w-full" />
        ) : groups.length === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-10 text-center text-sm text-muted-foreground">
            {(tasks.data ?? []).length === 0 ? t("tasks.none") : t("tasks.noMatch")}
          </p>
        ) : (
          <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border bg-card">
            <div
              className={Utils.cn(
                columns,
                "shrink-0 border-b bg-muted/50 py-2 text-xs font-medium text-muted-foreground"
              )}
            >
              <span>
                <span className="sr-only">{t("completion.column")}</span>
              </span>
              <span>{t("fields.title")}</span>
              <span>{t("fields.status")}</span>
              <span>{t("fields.deadline")}</span>
              <span>{t("fields.time")}</span>
              <span>{t("fields.calendar")}</span>
              <span>
                <span className="sr-only">{t("menu.column")}</span>
              </span>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {groups.map((one) => {
                const remaining = one.tasks
                  .filter((task) => task.status !== "done")
                  .reduce((sum, task) => sum + (Time.remaining(task.estimate, blocksOf(task.id), now) ?? 0), 0)
                const project = grouping === "project" ? projectsById.get(one.key) : undefined
                return (
                  <section key={one.key} aria-label={label(one.key)} className="border-t first:border-t-0">
                    <h2 className="sticky top-0 z-10 flex items-center gap-2 border-b bg-card px-4 py-1.5 text-xs font-semibold">
                      {project !== undefined ? (
                        <ProjectHeading.ProjectHeading project={project} spaces={spaces.data ?? []} />
                      ) : (
                        label(one.key)
                      )}
                      <span className="shrink-0 rounded-full bg-muted px-1.5 font-normal text-muted-foreground tabular-nums">
                        {one.tasks.length}
                      </span>
                      <span className="ms-auto shrink-0 font-normal text-muted-foreground tabular-nums">
                        {t("tasks.remaining", { time: Prague.duration(remaining) })}
                      </span>
                    </h2>
                    <ul>
                      {one.tasks.map((task) => (
                        <Row
                          key={task.id}
                          task={task}
                          blocks={blocksOf(task.id)}
                          now={now}
                          selected={task.id === selected}
                        />
                      ))}
                    </ul>
                  </section>
                )
              })}
            </div>
          </div>
        )}
      </div>
      <TaskPanel.TaskPanel className="w-96 shrink-0" />
    </div>
  )
}
