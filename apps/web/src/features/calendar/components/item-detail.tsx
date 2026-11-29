import type * as React from "react"
import * as ReactQuery from "@tanstack/react-query"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"
import * as Sonner from "sonner"

import * as IconButton from "@/components/icon-button"
import * as Button from "@/components/ui/button"
import * as Skeleton from "@/components/ui/skeleton"
import * as UseConfirmDrafts from "@/features/calendar/hooks/use-confirm-drafts"
import * as UseWhen from "@/features/calendar/hooks/use-when"
import type * as Grid from "@/features/calendar/lib/grid"
import * as Pointer from "@/features/calendar/lib/pointer"
import * as Completion from "@/features/tasks/components/completion"
import * as TaskBits from "@/features/tasks/components/task-bits"
import * as UseBlockMoveDialog from "@/features/tasks/hooks/use-block-move-dialog"
import * as UseClock from "@/features/tasks/hooks/use-clock"
import * as UseRemoveBlock from "@/features/tasks/hooks/use-remove-block"
import * as Work from "@/features/tasks/lib/work"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import type * as Api from "@/lib/api/generated/types.gen"
import * as Prague from "@/lib/prague"

const replies = ["accept", "tentative", "decline"] as const

const line = (icon: React.ReactNode, children: React.ReactNode) => (
  <div className="flex items-start gap-2.5">
    <span className="mt-0.5 text-muted-foreground [&_svg]:size-4">{icon}</span>
    <div className="min-w-0 flex-1 wrap-anywhere">{children}</div>
  </div>
)

function Heading({ color, title, detail }: { color: string; title: string; detail: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-1 h-3.5 w-1 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />
      <div className="grid min-w-0 gap-0.5">
        <h2 className="font-heading leading-snug font-medium wrap-anywhere">{title}</h2>
        <p className="text-xs text-muted-foreground">{detail}</p>
      </div>
    </div>
  )
}

function EventDetail({
  event,
  calendars,
  color,
  onEdit,
  onDone
}: {
  event: Api.EventEncoded
  calendars: ReadonlyArray<Api.CalendarEncoded>
  color: string
  onEdit: () => void
  onDone: () => void
}) {
  const { t } = ReactI18next.useTranslation("Calendar")
  const client = ReactQuery.useQueryClient()
  const when = UseWhen.useWhen()
  const failed = (error: unknown) => Sonner.toast.error(Work.reasonOf(error) ?? t("failed"))
  const settleAndClose = {
    onSuccess: () => {
      onDone()
      return client.invalidateQueries()
    },
    onError: failed
  }
  const cancel = ReactQuery.useMutation({ ...Queries.calendarCancelEventMutation(), ...settleAndClose })
  const confirm = ReactQuery.useMutation({ ...Queries.calendarConfirmDraftMutation(), ...settleAndClose })
  const reply = ReactQuery.useMutation({
    ...Queries.calendarReplyToEventMutation(),
    onSuccess: () => client.invalidateQueries(),
    onError: failed
  })
  const busy = cancel.isPending || confirm.isPending || reply.isPending
  const editable = Pointer.editable(event, calendars)
  const calendar = calendars.find((each) => each.id === event.calendar)?.name ?? ""

  return (
    <>
      <Heading
        color={color}
        title={event.title || t("untitled")}
        detail={
          <>
            {event.draft !== null && <span className="font-medium text-foreground">{t("draft.badge")} · </span>}
            {calendar}
          </>
        }
      />
      {event.draft?.refusal != null && (
        <p className="rounded-md bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">{event.draft.refusal}</p>
      )}
      <div className="grid gap-2">
        {line(
          <LucideReact.ClockIcon />,
          <span className="first-letter:uppercase">
            {event.allDay ? when.days(event.start, event.end) : when.span(event.start, event.end)}
          </span>
        )}
        {event.location !== null && line(<LucideReact.MapPinIcon />, event.location)}
        {event.attendees.length > 0 &&
          line(
            <LucideReact.UsersIcon />,
            <ul className="grid gap-1">
              {event.attendees.map((attendee) => (
                <li key={attendee.email ?? attendee.name} className="flex items-center gap-2">
                  <span className="truncate">{attendee.name ?? attendee.email}</span>
                  {attendee.organizer && <span className="text-xs text-muted-foreground">{t("event.organizer")}</span>}
                  <span className="ms-auto shrink-0 text-xs text-muted-foreground">{t(`rsvp.${attendee.rsvp}`)}</span>
                </li>
              ))}
            </ul>
          )}
        {event.notes !== null && line(<LucideReact.TextIcon />, <p className="whitespace-pre-wrap">{event.notes}</p>)}
        {!editable && event.kind !== "invitation" && (
          <p className="text-xs text-muted-foreground">{t("event.readonly", { calendar })}</p>
        )}
      </div>
      {event.kind === "invitation" && (
        <div className="grid gap-1.5">
          <span className="text-xs text-muted-foreground">
            {t("event.yourReply", { reply: t(`rsvp.${event.rsvp}`) })}
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {replies.map((answer) => (
              <Button.Button
                key={answer}
                size="sm"
                variant="outline"
                disabled={busy}
                onClick={() => reply.mutate({ path: { id: event.id }, body: { reply: answer } })}
              >
                {t(`reply.${answer}`)}
              </Button.Button>
            ))}
          </div>
        </div>
      )}
      {editable && (
        <div className="flex items-center gap-1.5 border-t pt-2.5">
          <IconButton.IconButton
            label={t(event.draft === null ? "event.cancel" : "event.discard")}
            className="me-auto text-destructive"
            disabled={busy}
            onClick={() => cancel.mutate({ path: { id: event.id } })}
          >
            <LucideReact.Trash2Icon />
          </IconButton.IconButton>
          {event.draft !== null && (
            <Button.Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => confirm.mutate({ path: { id: event.id } })}
            >
              {t("event.confirm")}
            </Button.Button>
          )}
          <Button.Button size="sm" disabled={busy} onClick={onEdit}>
            <LucideReact.PencilIcon />
            {t("item.edit")}
          </Button.Button>
        </div>
      )}
    </>
  )
}

function BlockDetail({
  block,
  color,
  onOpenTask,
  onDone
}: {
  block: Api.BlockEncoded
  color: string
  onOpenTask: () => void
  onDone: () => void
}) {
  const { t } = ReactI18next.useTranslation("Calendar")
  const work = ReactI18next.useTranslation("Work").t
  const when = UseWhen.useWhen()
  const task = ReactQuery.useQuery(Queries.workTaskOptions({ path: { id: block.task } }))
  const moveDialog = UseBlockMoveDialog.useBlockMoveDialog()
  const clock = UseClock.useClock()
  const remove = UseRemoveBlock.useRemoveBlock()
  const confirm = UseConfirmDrafts.useConfirmDrafts(onDone)
  const running = block.state === "running"

  return (
    <>
      <Heading color={color} title={block.title} detail={t(`item.state.${block.state}`)} />
      <div className="grid gap-2">
        {line(
          <LucideReact.ClockIcon />,
          <span className="first-letter:uppercase">
            {block.end === null
              ? `${when.day(block.start)}, ${block.start.slice(11)}–`
              : when.span(block.start, block.end)}
          </span>
        )}
        {task.isPending ? (
          <Skeleton.Skeleton className="h-5" />
        ) : (
          task.data !== undefined &&
          line(
            <LucideReact.SquareCheckIcon />,
            <span className="flex flex-wrap items-center gap-2">
              <Completion.DoneCheckbox task={task.data} />
              <TaskBits.StatusBadge status={task.data.status} />
              <span className="text-xs text-muted-foreground tabular-nums">
                {work("fields.spent")} {Prague.duration(task.data.spent)}
                {task.data.estimate !== null && ` / ${Prague.duration(task.data.estimate)}`}
              </span>
            </span>
          )
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1.5 border-t pt-2.5">
        {!running && (
          <>
            <IconButton.IconButton
              label={t("item.removeBlock")}
              className="me-auto text-destructive"
              onClick={() => {
                remove(block)
                onDone()
              }}
            >
              <LucideReact.Trash2Icon />
            </IconButton.IconButton>
            <Button.Button
              size="sm"
              variant="outline"
              onClick={() => {
                moveDialog.open({ block })
                onDone()
              }}
            >
              <LucideReact.CalendarClockIcon />
              {t("item.moveBlock")}
            </Button.Button>
          </>
        )}
        {block.state === "draft" && (
          <Button.Button
            size="sm"
            variant="outline"
            disabled={confirm.isPending}
            onClick={() =>
              confirm.mutate({
                body: { drafts: [block.id] as unknown as NonNullable<Api.WorkConfirmDraftsData["body"]["drafts"]> }
              })
            }
          >
            <LucideReact.CheckIcon />
            {t("event.confirm")}
          </Button.Button>
        )}
        {running ? (
          <Button.Button size="sm" variant="outline" disabled={clock.busy} onClick={clock.stop}>
            <LucideReact.SquareIcon />
            {work("work.stop")}
          </Button.Button>
        ) : (
          task.data !== undefined &&
          task.data.status !== "done" && (
            <Button.Button size="sm" variant="outline" disabled={clock.busy} onClick={() => clock.start(block.task)}>
              <LucideReact.PlayIcon />
              {work("work.start")}
            </Button.Button>
          )
        )}
        <Button.Button size="sm" className="ms-auto" onClick={onOpenTask}>
          {t("item.openTask")}
        </Button.Button>
      </div>
    </>
  )
}

/** What an event or a block in the grid is, with the actions that need no form. */
export function ItemDetail({
  item,
  calendars,
  colorOf,
  onClose,
  onEdit,
  onOpenTask
}: {
  item: Grid.Item
  calendars: ReadonlyArray<Api.CalendarEncoded>
  colorOf: (calendar: number) => string
  onClose: () => void
  onEdit: (event: Api.EventEncoded) => void
  onOpenTask: (block: Api.BlockEncoded) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      {item.kind === "event" ? (
        <EventDetail
          key={item.event.id}
          event={item.event}
          calendars={calendars}
          color={colorOf(item.event.calendar)}
          onEdit={() => onEdit(item.event)}
          onDone={onClose}
        />
      ) : (
        <BlockDetail
          key={item.block.id}
          block={item.block}
          color={colorOf(item.block.calendar)}
          onOpenTask={() => onOpenTask(item.block)}
          onDone={onClose}
        />
      )}
    </div>
  )
}
