import * as React from "react"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"

import * as IconButton from "@/components/icon-button"
import * as Button from "@/components/ui/button"
import * as Dialog from "@/components/ui/dialog"
import * as DropdownMenu from "@/components/ui/dropdown-menu"
import * as Input from "@/components/ui/input"
import * as Textarea from "@/components/ui/textarea"
import * as UseChangeProject from "@/features/tasks/hooks/use-change-project"
import type * as Api from "@/lib/api/generated/types.gen"

const projectStatuses: ReadonlyArray<Api.ProjectEncoded["status"]> = ["active", "paused", "done"]

function DescriptionDialog({
  project,
  open,
  onOpenChange
}: {
  project: Api.ProjectEncoded
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { t } = ReactI18next.useTranslation("Work")
  const change = UseChangeProject.useChangeProject(project.id)
  const [text, setText] = React.useState(project.description ?? "")
  return (
    <Dialog.Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.DialogContent className="sm:max-w-md">
        <form
          className="contents"
          onSubmit={(event) => {
            event.preventDefault()
            const description = text.trim() === "" ? null : text.trim()
            if (description === project.description) return onOpenChange(false)
            change({ description }, () => onOpenChange(false))
          }}
        >
          <Dialog.DialogHeader>
            <Dialog.DialogTitle>{t("project.descriptionTitle", { name: project.name })}</Dialog.DialogTitle>
            <Dialog.DialogDescription>{t("project.descriptionHint")}</Dialog.DialogDescription>
          </Dialog.DialogHeader>
          <Dialog.DialogBody>
            <Textarea.Textarea
              rows={6}
              aria-label={t("project.description")}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </Dialog.DialogBody>
          <Dialog.DialogFooter>
            <Button.Button type="submit">{t("edit.save")}</Button.Button>
          </Dialog.DialogFooter>
        </form>
      </Dialog.DialogContent>
    </Dialog.Dialog>
  )
}

/** A project's group header: its name, space and status, each changed from its menu. */
export function ProjectHeading({
  project,
  spaces
}: {
  project: Api.ProjectEncoded
  spaces: ReadonlyArray<Api.SpaceEncoded>
}) {
  const { t } = ReactI18next.useTranslation("Work")
  const change = UseChangeProject.useChangeProject(project.id)
  const [renaming, setRenaming] = React.useState(false)
  const [describing, setDescribing] = React.useState(false)
  const renameAsked = React.useRef(false)
  const space = spaces.find((one) => one.id === project.space)

  const rename = (name: string) => {
    setRenaming(false)
    if (name.trim() !== "" && name.trim() !== project.name) change({ name: name.trim() })
  }

  return (
    <span className="flex min-w-0 items-center gap-2">
      {renaming ? (
        <Input.Input
          autoFocus
          onFocus={(event) => event.currentTarget.select()}
          defaultValue={project.name}
          aria-label={t("project.name")}
          className="h-7 w-56 text-xs font-semibold"
          onBlur={(event) => rename(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") event.currentTarget.value = project.name
            if (event.key === "Enter" || event.key === "Escape") event.currentTarget.blur()
          }}
        />
      ) : (
        <span className="truncate">{project.name}</span>
      )}
      {space !== undefined && (
        <span className="inline-flex shrink-0 items-center gap-1 font-normal text-muted-foreground">
          <span className="size-2 rounded-full" style={{ backgroundColor: space.color }} aria-hidden="true" />
          {space.name}
        </span>
      )}
      {project.status !== "active" && (
        <span className="shrink-0 rounded-full bg-muted px-1.5 font-normal text-muted-foreground">
          {t(`projectStatus.${project.status}`)}
        </span>
      )}
      <DropdownMenu.DropdownMenu>
        <DropdownMenu.DropdownMenuTrigger asChild>
          <IconButton.IconButton label={t("project.menu", { name: project.name })} className="size-6">
            <LucideReact.EllipsisIcon />
          </IconButton.IconButton>
        </DropdownMenu.DropdownMenuTrigger>
        <DropdownMenu.DropdownMenuContent
          align="start"
          className="w-auto min-w-44"
          onCloseAutoFocus={(event) => {
            // The name box opens once the menu has let go of the focus, or the menu would take it back and end the rename.
            if (!renameAsked.current) return
            renameAsked.current = false
            event.preventDefault()
            setRenaming(true)
          }}
        >
          <DropdownMenu.DropdownMenuItem onSelect={() => (renameAsked.current = true)}>
            <LucideReact.PencilIcon />
            {t("project.rename")}
          </DropdownMenu.DropdownMenuItem>
          <DropdownMenu.DropdownMenuItem onSelect={() => setDescribing(true)}>
            <LucideReact.TextIcon />
            {t("project.describe")}
          </DropdownMenu.DropdownMenuItem>
          <DropdownMenu.DropdownMenuSeparator />
          <DropdownMenu.DropdownMenuSub>
            <DropdownMenu.DropdownMenuSubTrigger>{t("fields.space")}</DropdownMenu.DropdownMenuSubTrigger>
            <DropdownMenu.DropdownMenuSubContent>
              <DropdownMenu.DropdownMenuRadioGroup
                value={project.space}
                onValueChange={(value) => change({ space: value })}
              >
                {spaces
                  .filter((one) => !one.archived || one.id === project.space)
                  .map((one) => (
                    <DropdownMenu.DropdownMenuRadioItem key={one.id} value={one.id}>
                      {one.name}
                    </DropdownMenu.DropdownMenuRadioItem>
                  ))}
              </DropdownMenu.DropdownMenuRadioGroup>
            </DropdownMenu.DropdownMenuSubContent>
          </DropdownMenu.DropdownMenuSub>
          <DropdownMenu.DropdownMenuSub>
            <DropdownMenu.DropdownMenuSubTrigger>{t("fields.status")}</DropdownMenu.DropdownMenuSubTrigger>
            <DropdownMenu.DropdownMenuSubContent>
              <DropdownMenu.DropdownMenuRadioGroup
                value={project.status}
                onValueChange={(value) => change({ status: value as Api.ProjectEncoded["status"] })}
              >
                {projectStatuses.map((one) => (
                  <DropdownMenu.DropdownMenuRadioItem key={one} value={one}>
                    {t(`projectStatus.${one}`)}
                  </DropdownMenu.DropdownMenuRadioItem>
                ))}
              </DropdownMenu.DropdownMenuRadioGroup>
            </DropdownMenu.DropdownMenuSubContent>
          </DropdownMenu.DropdownMenuSub>
        </DropdownMenu.DropdownMenuContent>
      </DropdownMenu.DropdownMenu>
      {describing && <DescriptionDialog project={project} open={describing} onOpenChange={setDescribing} />}
    </span>
  )
}
