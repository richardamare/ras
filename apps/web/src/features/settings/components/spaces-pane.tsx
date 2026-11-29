import * as React from "react"
import * as ReactQuery from "@tanstack/react-query"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"

import * as Badge from "@/components/ui/badge"
import * as Button from "@/components/ui/button"
import * as Input from "@/components/ui/input"
import * as Select from "@/components/ui/select"
import * as Skeleton from "@/components/ui/skeleton"
import * as SettingsSection from "@/features/settings/components/settings-section"
import * as UseSettle from "@/features/settings/hooks/use-settle"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import type * as Api from "@/lib/api/generated/types.gen"

const noCalendar = "none"

function SpaceRow({ space, calendars }: { space: Api.SpaceEncoded; calendars: ReadonlyArray<Api.CalendarEncoded> }) {
  const { t } = ReactI18next.useTranslation("Settings")
  const settle = UseSettle.useSettle()
  const change = ReactQuery.useMutation({ ...Queries.workChangeSpaceMutation(), ...settle })
  const archive = ReactQuery.useMutation({ ...Queries.workArchiveSpaceMutation(), ...settle })
  const [name, setName] = React.useState(space.name)
  const writable = calendars.filter((calendar) => calendar.writable && calendar.enabled)

  return (
    <SettingsSection.Row muted={space.archived}>
      <input
        type="color"
        aria-label={t("spaces.color")}
        value={space.color}
        disabled={space.archived}
        onChange={(event) => change.mutate({ path: { id: space.id }, body: { color: event.target.value } })}
        className="size-7 shrink-0 cursor-pointer rounded-md border bg-transparent p-0.5"
      />
      <Input.Input
        aria-label={t("spaces.name")}
        value={name}
        disabled={space.archived}
        onChange={(event) => setName(event.target.value)}
        onBlur={() => {
          if (name.trim() !== "" && name !== space.name)
            change.mutate({ path: { id: space.id }, body: { name: name.trim() } })
        }}
        className="h-8 min-w-0 flex-1"
      />
      {space.default ? (
        <Badge.Badge variant="secondary">{t("spaces.default")}</Badge.Badge>
      ) : space.archived ? (
        <Badge.Badge variant="outline">{t("spaces.archived")}</Badge.Badge>
      ) : (
        <>
          <Button.Button
            size="sm"
            variant="ghost"
            onClick={() => change.mutate({ path: { id: space.id }, body: { default: true } })}
          >
            {t("spaces.makeDefault")}
          </Button.Button>
          <Button.Button size="sm" variant="ghost" onClick={() => archive.mutate({ path: { id: space.id } })}>
            <LucideReact.ArchiveIcon />
            {t("spaces.archive")}
          </Button.Button>
        </>
      )}
      <span className="flex basis-full items-center gap-2 ps-10 text-xs text-muted-foreground">
        {t("spaces.blocksGoTo")}
        <Select.Select
          value={space.calendar === null ? noCalendar : String(space.calendar)}
          disabled={space.archived}
          onValueChange={(value) =>
            change.mutate({ path: { id: space.id }, body: { calendar: value === noCalendar ? null : Number(value) } })
          }
        >
          <Select.SelectTrigger size="sm" aria-label={t("spaces.calendar")} className="min-w-48">
            <Select.SelectValue />
          </Select.SelectTrigger>
          <Select.SelectContent>
            <Select.SelectItem value={noCalendar}>{t("spaces.noCalendar")}</Select.SelectItem>
            {writable.map((calendar) => (
              <Select.SelectItem key={calendar.id} value={String(calendar.id)}>
                {calendar.name}
              </Select.SelectItem>
            ))}
          </Select.SelectContent>
        </Select.Select>
      </span>
    </SettingsSection.Row>
  )
}

function AddSpace() {
  const { t } = ReactI18next.useTranslation("Settings")
  const settle = UseSettle.useSettle()
  const add = ReactQuery.useMutation({ ...Queries.workAddSpaceMutation(), ...settle })
  const [name, setName] = React.useState("")
  const [color, setColor] = React.useState("#4f6bed")

  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        add.mutate({ body: { name: name.trim(), color } }, { onSuccess: () => setName("") })
      }}
    >
      <input
        type="color"
        aria-label={t("spaces.color")}
        value={color}
        onChange={(event) => setColor(event.target.value)}
        className="size-8 shrink-0 cursor-pointer rounded-md border bg-transparent p-0.5"
      />
      <Input.Input
        placeholder={t("spaces.newName")}
        aria-label={t("spaces.newName")}
        value={name}
        onChange={(event) => setName(event.target.value)}
        className="max-w-56"
      />
      <Button.Button type="submit" variant="outline" disabled={name.trim() === "" || add.isPending}>
        <LucideReact.PlusIcon />
        {t("spaces.add")}
      </Button.Button>
    </form>
  )
}

export function SpacesPane() {
  const { t } = ReactI18next.useTranslation("Settings")
  const spaces = ReactQuery.useQuery(Queries.workSpacesOptions())
  const calendars = ReactQuery.useQuery(Queries.calendarCalendarsOptions({ query: { includeDisabled: "true" } }))

  return (
    <>
      {spaces.isPending && <Skeleton.Skeleton className="h-24" />}
      <SettingsSection.List label={t("spaces.title")}>
        {(spaces.data ?? []).map((space) => (
          <SpaceRow key={space.id} space={space} calendars={calendars.data ?? []} />
        ))}
      </SettingsSection.List>
      <AddSpace />
    </>
  )
}
