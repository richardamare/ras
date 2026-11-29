import * as ReactQuery from "@tanstack/react-query"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"

import * as IconButton from "@/components/icon-button"
import * as TaskDetail from "@/features/tasks/components/task-detail"
import * as UseTaskParams from "@/features/tasks/hooks/use-task-params"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import * as Utils from "@/lib/utils"

/** The task the address names, in a panel beside the page; nothing while no task is named. */
export function TaskPanel({ className }: { className?: string }) {
  const { t } = ReactI18next.useTranslation("Work")
  const [{ task, comment }, set] = UseTaskParams.useTaskParams()
  const found = ReactQuery.useQuery({
    ...Queries.workTaskOptions({ path: { id: task ?? "" } }),
    enabled: task !== null
  })
  if (task === null) return null
  const close = () => void set({ task: null, comment: null })
  return (
    <aside
      aria-label={found.data?.title ?? t("panel.label")}
      className={Utils.cn("relative flex min-h-0 flex-col gap-4 rounded-xl border bg-card pb-4", className)}
    >
      <IconButton.IconButton label={t("panel.close")} className="absolute top-2 right-2" onClick={close}>
        <LucideReact.XIcon />
      </IconButton.IconButton>
      <TaskDetail.TaskDetail key={task} id={task} comment={comment} frame={TaskDetail.panelFrame} onClose={close} />
    </aside>
  )
}
