import * as React from "react"
import * as ReactQuery from "@tanstack/react-query"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"
import * as Sonner from "sonner"

import * as IconButton from "@/components/icon-button"
import * as Button from "@/components/ui/button"
import * as Select from "@/components/ui/select"
import * as Separator from "@/components/ui/separator"
import * as Skeleton from "@/components/ui/skeleton"
import * as Textarea from "@/components/ui/textarea"
import * as Completion from "@/features/tasks/components/completion"
import * as TaskBits from "@/features/tasks/components/task-bits"
import * as UseAssignee from "@/features/tasks/hooks/use-assignee"
import * as TaskEdit from "@/features/tasks/components/task-edit"
import * as Work from "@/features/tasks/lib/work"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import * as Prague from "@/lib/prague"
import * as Utils from "@/lib/utils"
import * as CopyLink from "@/components/copy-link"
import * as TaskUrl from "@/features/tasks/lib/url"
import * as WorkActions from "@/features/tasks/components/work-actions"
import * as WorkLog from "@/features/tasks/components/work-log"

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid content-start gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <span className="text-sm">{children}</span>
    </div>
  )
}

type Slot = React.ComponentType<{ className?: string; children?: React.ReactNode }>

/** Where the detail sits: the dialog's header, title and body, or the side panel's. */
export interface Frame {
  readonly Header: Slot
  readonly Title: Slot
  readonly Body: Slot
}

export const panelFrame: Frame = {
  Header: ({ className, children }) => (
    <div className={Utils.cn("flex shrink-0 flex-col gap-1.5 ps-4 pe-10 pt-4", className)}>{children}</div>
  ),
  Title: ({ className, children }) => (
    <h2 className={Utils.cn("font-heading text-base leading-snug font-medium", className)}>{children}</h2>
  ),
  Body: ({ className, children }) => (
    <div className={Utils.cn("min-h-0 flex-1 overflow-y-auto px-4 py-1", className)}>{children}</div>
  )
}

/** A task's fields, brief, links, work blocks and comments, each edited in place. */
export function TaskDetail({
  id,
  comment: pointed,
  frame: { Header, Title, Body },
  onClose
}: {
  id: string
  comment: string | null
  frame: Frame
  onClose: () => void
}) {
  const { t } = ReactI18next.useTranslation("Work")
  const client = ReactQuery.useQueryClient()
  const assignee = UseAssignee.useAssignee()
  const task = ReactQuery.useQuery(Queries.workTaskOptions({ path: { id } }))
  const agents = ReactQuery.useQuery(Queries.globalAgentsOptions())
  const note = React.useRef<HTMLTextAreaElement>(null)
  const askForNote = React.useRef(false)
  const [text, setText] = React.useState("")
  const [editing, setEditing] = React.useState(false)
  const settle = {
    onSuccess: () => {
      setText("")
      return client.invalidateQueries()
    },
    onError: (error: unknown) => Sonner.toast.error(Work.reasonOf(error) ?? t("failed"))
  }
  const comment = ReactQuery.useMutation({ ...Queries.workCommentMutation(), ...settle })
  const change = ReactQuery.useMutation({ ...Queries.workChangeTaskMutation(), ...settle })

  const loaded = task.data !== undefined
  React.useEffect(() => {
    if (loaded && pointed !== null) document.getElementById(`comment-${pointed}`)?.scrollIntoView({ block: "center" })
  }, [loaded, pointed])

  if (task.isPending)
    return (
      <>
        <Header>
          <Title>
            <Skeleton.Skeleton className="h-5 w-48" />
          </Title>
        </Header>
        <Skeleton.Skeleton className="mx-4 h-40" />
      </>
    )
  if (task.data === undefined)
    return (
      <Header>
        <Title>{t("notFound")}</Title>
      </Header>
    )
  const found = task.data

  /** A move into blocked or review takes the comment box as its note: what is needed, or what to check. */
  const move = (status: Work.Status) => {
    if (!Work.explained.includes(status)) return change.mutate({ path: { id }, body: { status } })
    if (text.trim() === "") {
      Sonner.toast.info(t(status === "blocked" ? "statusNote.blocked" : "statusNote.review"))
      askForNote.current = true
      return
    }
    change.mutate({ path: { id }, body: { status, comment: text.trim() } })
  }

  return (
    <>
      <Header className="flex-row items-start gap-1">
        <span className="flex pt-1.5 pe-1.5">
          <Completion.DoneCheckbox task={found} />
        </span>
        <Title className="min-w-0 flex-1 pt-1">{found.title}</Title>
        <IconButton.IconButton
          label={t("edit.button")}
          className="-my-1 size-8 shrink-0"
          disabled={editing}
          onClick={() => setEditing(true)}
        >
          <LucideReact.PencilIcon />
        </IconButton.IconButton>
        <CopyLink.CopyLink url={TaskUrl.taskUrl(id)} className="-my-1 size-8 shrink-0" />
        <TaskEdit.DeleteButton task={found} onDeleted={onClose} />
      </Header>
      <Body className="grid gap-5 pb-1">
        <WorkActions.WorkButtons task={found} />
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg border bg-muted/30 p-3">
          <Field label={t("fields.status")}>
            <Select.Select value={found.status} onValueChange={(value) => move(value as Work.Status)}>
              <Select.SelectTrigger size="sm" aria-label={t("fields.status")} className="h-7 w-full bg-background">
                <Select.SelectValue />
              </Select.SelectTrigger>
              <Select.SelectContent
                onCloseAutoFocus={(event) => {
                  if (!askForNote.current) return
                  askForNote.current = false
                  event.preventDefault()
                  note.current?.focus()
                }}
              >
                {Work.statuses.map((status) => (
                  <Select.SelectItem key={status} value={status}>
                    {t(`status.${status}`)}
                  </Select.SelectItem>
                ))}
              </Select.SelectContent>
            </Select.Select>
          </Field>
          <Field label={t("fields.assignee")}>
            <Select.Select
              value={found.assignee}
              onValueChange={(value) => change.mutate({ path: { id }, body: { assignee: value } })}
            >
              <Select.SelectTrigger size="sm" aria-label={t("fields.assignee")} className="h-7 w-full bg-background">
                <Select.SelectValue />
              </Select.SelectTrigger>
              <Select.SelectContent>
                {[
                  ...new Set([
                    "owner",
                    ...(agents.data ?? []).filter((agent) => !agent.archived).map((agent) => agent.slug),
                    found.assignee
                  ])
                ].map((person) => (
                  <Select.SelectItem key={person} value={person}>
                    <TaskBits.Assignee assignee={person} />
                  </Select.SelectItem>
                ))}
              </Select.SelectContent>
            </Select.Select>
          </Field>
          <Field label={t("fields.project")}>
            <TaskEdit.ProjectSelect task={found} />
          </Field>
          <Field label={t("fields.priority")}>
            <TaskEdit.PrioritySelect task={found} />
          </Field>
          <Field label={t("fields.deadline")}>
            <TaskEdit.DeadlineInput task={found} />
          </Field>
          <Field label={t("fields.estimate")}>
            <TaskEdit.EstimateInput task={found} />
          </Field>
          <Field label={t("fields.spent")}>{Prague.duration(found.spent)}</Field>
        </div>
        <section className="grid gap-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("brief")}</h3>
          {editing ? (
            <TaskEdit.BriefForm task={found} onDone={() => setEditing(false)} />
          ) : (
            <p
              className={
                found.body.length > 0
                  ? "text-sm leading-relaxed wrap-anywhere whitespace-pre-wrap"
                  : "text-sm text-muted-foreground"
              }
            >
              {found.body.length > 0 ? found.body : t("noBody")}
            </p>
          )}
        </section>
        <section className="grid gap-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("links.title")}</h3>
          <TaskEdit.Links task={found} />
        </section>
        <section className="grid gap-2">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{t("log.title")}</h3>
          <WorkLog.WorkLog task={id} />
        </section>
        <Separator.Separator />
        <section className="grid gap-3">
          <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            {t("comments", { count: found.comments.length })}
          </h3>
          {found.comments.length > 0 && (
            <ol className="grid gap-3 border-s ps-4">
              {found.comments.map((one) => (
                <li
                  key={one.id}
                  id={`comment-${one.id}`}
                  className={Utils.cn(
                    "group relative -ms-2 grid scroll-m-4 gap-1 rounded-md px-2 py-1",
                    one.id === pointed && "bg-primary-soft"
                  )}
                >
                  <span
                    className="absolute top-2.5 -start-[0.8rem] size-2 rounded-full bg-border ring-4 ring-background"
                    aria-hidden="true"
                  />
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <span className="font-medium text-foreground">{assignee(one.author)}</span>·
                    <span>{one.at.replace("T", " ")}</span>
                    <CopyLink.CopyLink
                      url={TaskUrl.taskUrl(id, one.id)}
                      className="ms-auto size-6 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [&_svg]:size-3.5"
                    />
                  </span>
                  <p className="text-sm wrap-anywhere whitespace-pre-wrap">{one.text}</p>
                </li>
              ))}
            </ol>
          )}
          <form
            className="grid gap-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (text.trim().length > 0) comment.mutate({ path: { id }, body: { text: text.trim() } })
            }}
          >
            <Textarea.Textarea
              ref={note}
              aria-label={t("comment")}
              placeholder={t("comment")}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
            <Button.Button
              className="justify-self-end"
              type="submit"
              variant="outline"
              disabled={comment.isPending || text.trim().length === 0}
            >
              {t("addComment")}
            </Button.Button>
          </form>
        </section>
      </Body>
    </>
  )
}
