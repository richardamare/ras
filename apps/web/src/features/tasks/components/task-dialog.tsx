import * as Dialog from "@/components/ui/dialog"
import * as TaskDetail from "@/features/tasks/components/task-detail"
import * as UseTaskParams from "@/features/tasks/hooks/use-task-params"

const frame: TaskDetail.Frame = {
  Header: Dialog.DialogHeader,
  Title: Dialog.DialogTitle,
  Body: Dialog.DialogBody
}

/** The task the address names, over whichever page is open. */
export function TaskDialog() {
  const [{ task, comment }, set] = UseTaskParams.useTaskParams()
  const close = () => void set({ task: null, comment: null })
  return (
    <Dialog.Dialog open={task !== null} onOpenChange={(open) => !open && close()}>
      <Dialog.DialogContent className="sm:max-w-xl" aria-describedby={undefined}>
        {task !== null && (
          <TaskDetail.TaskDetail key={task} id={task} comment={comment} frame={frame} onClose={close} />
        )}
      </Dialog.DialogContent>
    </Dialog.Dialog>
  )
}
