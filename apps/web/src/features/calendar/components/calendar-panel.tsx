import * as React from "react"
import * as ReactQuery from "@tanstack/react-query"
import * as LucideReact from "lucide-react"
import * as RadixUi from "radix-ui"
import * as ReactI18next from "react-i18next"

import * as CopyLink from "@/components/copy-link"
import * as Button from "@/components/ui/button"
import * as Skeleton from "@/components/ui/skeleton"
import * as ItemDetail from "@/features/calendar/components/item-detail"
import * as PanelBits from "@/features/calendar/components/panel-bits"
import * as TaskDetail from "@/features/tasks/components/task-detail"
import type * as Grid from "@/features/calendar/lib/grid"
import * as Plan from "@/features/calendar/lib/plan"
import * as Url from "@/features/calendar/lib/url"
import * as TaskTime from "@/features/tasks/lib/time"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import type * as Api from "@/lib/api/generated/types.gen"
import * as Utils from "@/lib/utils"

interface Props {
  readonly item: Grid.Item | null
  /** The task open in the panel, and the comment in it a link points at; it takes the panel over an open item. */
  readonly task: { readonly id: string; readonly comment: string | null } | null
  /** The events in view, where Inbox finds the invitations to answer. */
  readonly events: ReadonlyArray<Api.EventEncoded>
  readonly calendars: ReadonlyArray<Api.CalendarEncoded>
  readonly now: string
  readonly colorOf: (calendar: number) => string
  readonly onOpenEvent: (event: Api.EventEncoded) => void
  readonly onOpenTask: (task: string) => void
  readonly onClose: () => void
  readonly onEdit: (event: Api.EventEncoded) => void
}

/**
 * The column beside the grid: Plan, Inbox and Review list what waits on the owner, and a selected event, block or task
 * opens here in their place, so the grid stays in view.
 */
export function CalendarPanel({
  item,
  task,
  events,
  calendars,
  now,
  colorOf,
  onOpenEvent,
  onOpenTask,
  onClose,
  onEdit
}: Props) {
  const { t } = ReactI18next.useTranslation("Calendar")
  const [tab, setTab] = React.useState<Plan.Tab>("plan")
  const tasks = ReactQuery.useQuery(Queries.workTasksOptions())
  const blocks = ReactQuery.useQuery(Queries.workBlocksOptions({ query: TaskTime.span }))
  const projects = ReactQuery.useQuery(Queries.workProjectsOptions())
  const projectNames = new Map((projects.data ?? []).map((one) => [one.id, one.name]))

  const allTasks = tasks.data ?? []
  const allBlocks = blocks.data ?? []
  const plan = Plan.plan(allTasks, allBlocks, now)
  const inbox = Plan.inbox(allTasks)
  const review = Plan.inReview(allTasks)
  const invitations = Plan.toAnswer(events)
  const counts: Record<Plan.Tab, number> = {
    plan: plan.thisWeek.length + plan.later.length + plan.undated.length,
    inbox: invitations.length + inbox.length,
    review: review.length
  }

  const section = (title: string, list: ReadonlyArray<Api.TaskSummaryEncoded>) => (
    <section aria-label={title} className="grid gap-1.5">
      <PanelBits.SectionTitle count={list.length}>{title}</PanelBits.SectionTitle>
      <ul className="grid gap-1.5">
        {list.map((one) => (
          <PanelBits.TaskCard
            key={one.id}
            task={one}
            project={one.project === null ? undefined : projectNames.get(one.project)}
            remaining={TaskTime.remaining(
              one.estimate,
              allBlocks.filter((block) => block.task === one.id),
              now
            )}
            onOpen={() => onOpenTask(one.id)}
          />
        ))}
      </ul>
    </section>
  )

  const detail =
    task !== null ? (
      <div className="flex min-h-0 flex-1 flex-col gap-4 pb-4">
        <TaskDetail.TaskDetail
          key={task.id}
          id={task.id}
          comment={task.comment}
          frame={TaskDetail.panelFrame}
          onClose={onClose}
        />
      </div>
    ) : item !== null ? (
      <div className="min-h-0 flex-1 overflow-y-auto p-3">
        <ItemDetail.ItemDetail
          item={item}
          calendars={calendars}
          colorOf={colorOf}
          onClose={onClose}
          onEdit={onEdit}
          onOpenTask={(block) => onOpenTask(block.task)}
        />
      </div>
    ) : null

  return (
    <aside
      aria-label={t("panel.label")}
      className="flex w-80 shrink-0 flex-col overflow-hidden rounded-xl border bg-sidebar"
    >
      {detail !== null ? (
        <>
          <div className="flex h-12 shrink-0 items-center gap-1 border-b px-2">
            <Button.Button size="sm" variant="ghost" className="me-auto" onClick={onClose}>
              <LucideReact.ArrowLeftIcon />
              {t("panel.back", { tab: t(`panel.tab.${tab}`) })}
            </Button.Button>
            {task === null && item !== null && <CopyLink.CopyLink url={Url.itemUrl(item)} className="size-7" />}
          </div>
          {detail}
        </>
      ) : (
        <RadixUi.Tabs.Root
          value={tab}
          onValueChange={(value) => setTab(value as Plan.Tab)}
          className="flex min-h-0 flex-1 flex-col"
        >
          <RadixUi.Tabs.List className="flex h-12 shrink-0 items-center gap-1 border-b px-2">
            {Plan.tabs.map((one) => (
              <RadixUi.Tabs.Trigger
                key={one}
                value={one}
                className={Utils.cn(
                  "flex h-7 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  "data-[state=active]:bg-secondary data-[state=active]:text-foreground"
                )}
              >
                {t(`panel.tab.${one}`)}
                <span className="text-xs text-muted-foreground tabular-nums">{counts[one]}</span>
              </RadixUi.Tabs.Trigger>
            ))}
          </RadixUi.Tabs.List>
          {tasks.isPending || blocks.isPending ? (
            <div className="grid gap-2 p-3">
              <Skeleton.Skeleton className="h-12" />
              <Skeleton.Skeleton className="h-12" />
            </div>
          ) : (
            <>
              <RadixUi.Tabs.Content value="plan" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3">
                <p className="text-xs text-muted-foreground">{t("panel.hint")}</p>
                {section(t("panel.thisWeek"), plan.thisWeek)}
                {plan.later.length > 0 && section(t("panel.later"), plan.later)}
                {section(t("panel.undated"), plan.undated)}
              </RadixUi.Tabs.Content>
              <RadixUi.Tabs.Content value="inbox" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3">
                <section aria-label={t("panel.invitations")} className="grid gap-1.5">
                  <PanelBits.SectionTitle count={invitations.length}>{t("panel.invitations")}</PanelBits.SectionTitle>
                  <ul className="grid gap-1.5">
                    {invitations.map((event) => (
                      <PanelBits.InvitationRow key={event.id} event={event} onOpen={() => onOpenEvent(event)} />
                    ))}
                  </ul>
                </section>
                {section(t("panel.unsorted"), inbox)}
              </RadixUi.Tabs.Content>
              <RadixUi.Tabs.Content value="review" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3">
                {section(t("panel.review"), review)}
              </RadixUi.Tabs.Content>
            </>
          )}
        </RadixUi.Tabs.Root>
      )}
    </aside>
  )
}
