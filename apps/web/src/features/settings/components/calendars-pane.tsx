import * as ReactQuery from "@tanstack/react-query"
import * as ReactI18next from "react-i18next"

import * as Checkbox from "@/components/ui/checkbox"
import * as Skeleton from "@/components/ui/skeleton"
import * as SettingsSection from "@/features/settings/components/settings-section"
import * as UseSettle from "@/features/settings/hooks/use-settle"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import * as Utils from "@/lib/utils"

function Toggle({
  label,
  checked,
  disabled = false,
  onChange
}: {
  label: string
  checked: boolean
  disabled?: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label
      className={Utils.cn("flex cursor-pointer items-center gap-1.5 text-xs", disabled && "cursor-default opacity-50")}
    >
      <Checkbox.Checkbox checked={checked} disabled={disabled} onCheckedChange={(value) => onChange(value === true)} />
      {label}
    </label>
  )
}

/** Each calendar ras syncs, and whether it is on the calendar; one off the calendar stays synced. */
export function CalendarsPane({
  hidden,
  onToggle
}: {
  hidden: ReadonlySet<number>
  onToggle: (calendar: number) => void
}) {
  const { t } = ReactI18next.useTranslation("Settings")
  const settle = UseSettle.useSettle()
  const calendars = ReactQuery.useQuery(Queries.calendarCalendarsOptions({ query: { includeDisabled: "true" } }))
  const spaces = ReactQuery.useQuery(Queries.workSpacesOptions())
  const change = ReactQuery.useMutation({ ...Queries.calendarChangeCalendarMutation(), ...settle })

  if (calendars.isPending) return <Skeleton.Skeleton className="h-24" />
  if (calendars.data?.length === 0) return <p className="text-sm text-muted-foreground">{t("calendars.none")}</p>

  return (
    <SettingsSection.List label={t("calendars.title")}>
      {(calendars.data ?? []).map((calendar) => {
        const writers = (spaces.data ?? []).filter((space) => space.calendar === calendar.id && !space.archived)
        return (
          <SettingsSection.Row key={calendar.id} muted={!calendar.enabled}>
            <span
              className="size-3 shrink-0 rounded-full"
              style={{ backgroundColor: calendar.color }}
              aria-hidden="true"
            />
            <span className="grid min-w-0 flex-1">
              <span className="truncate font-medium">{calendar.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {writers.length > 0
                  ? t("calendars.blocksOf", { spaces: writers.map((space) => space.name).join(", ") })
                  : t(calendar.writable ? "calendars.writable" : "calendars.readonly")}
              </span>
            </span>
            <Toggle
              label={t("calendars.onTheCalendar")}
              checked={calendar.enabled && !hidden.has(calendar.id)}
              disabled={!calendar.enabled}
              onChange={() => onToggle(calendar.id)}
            />
            <Toggle
              label={t("calendars.synced")}
              checked={calendar.enabled}
              onChange={(enabled) => change.mutate({ path: { id: String(calendar.id) }, body: { enabled } })}
            />
          </SettingsSection.Row>
        )
      })}
    </SettingsSection.List>
  )
}
