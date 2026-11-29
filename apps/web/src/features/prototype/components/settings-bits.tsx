import * as React from "react"
import * as LucideReact from "lucide-react"

import * as Badge from "@/components/ui/badge"
import * as Button from "@/components/ui/button"
import * as Checkbox from "@/components/ui/checkbox"
import * as Input from "@/components/ui/input"
import type * as UseSettingsSample from "@/features/prototype/hooks/use-settings-sample"
import * as Settings from "@/features/prototype/lib/settings"
import type * as Api from "@/lib/api/generated/types.gen"
import * as Utils from "@/lib/utils"

/* PROTOTYPE: the rows the Settings panes are made of. */

type Props = { readonly settings: UseSettingsSample.SettingsSample }

function Toggle({
  label,
  checked,
  disabled = false,
  onChange
}: {
  readonly label: string
  readonly checked: boolean
  readonly disabled?: boolean
  readonly onChange: (checked: boolean) => void
}) {
  return (
    <label
      className={Utils.cn("flex cursor-pointer items-center gap-1.5 text-xs", disabled && "cursor-default opacity-40")}
    >
      <Checkbox.Checkbox checked={checked} disabled={disabled} onCheckedChange={(value) => onChange(value === true)} />
      {label}
    </label>
  )
}

export function CalendarRow({ settings, calendar }: Props & { readonly calendar: Settings.Calendar }) {
  const writers = settings.spaces.filter((space) => space.calendar === calendar.id && !space.archived)
  return (
    <div className={Utils.cn("flex items-center gap-3 py-2 text-sm", !calendar.enabled && "opacity-60")}>
      <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: calendar.color }} />
      <span className="grid min-w-0 flex-1">
        <span className="truncate font-medium">{calendar.name}</span>
        <span className="truncate text-xs text-muted-foreground">
          {writers.length > 0
            ? `Work blocks of ${writers.map((space) => space.name).join(", ")}`
            : calendar.writable
              ? "Writable"
              : "Read only, takes replies"}
        </span>
      </span>
      <Toggle
        label="On the calendar"
        checked={calendar.enabled && calendar.shown}
        disabled={!calendar.enabled}
        onChange={(shown) => settings.changeCalendar(calendar.id, { shown })}
      />
      <Toggle
        label="Synced"
        checked={calendar.enabled}
        onChange={(enabled) => settings.changeCalendar(calendar.id, { enabled })}
      />
    </div>
  )
}

export function SpaceRow({ settings, space }: Props & { readonly space: Api.SpaceEncoded }) {
  const writable = settings.calendars.filter((calendar) => calendar.writable && calendar.enabled)
  return (
    <div className={Utils.cn("grid gap-1.5 py-2 text-sm", space.archived && "opacity-50")}>
      <div className="flex items-center gap-3">
        <span className="size-3 shrink-0 rounded-full" style={{ backgroundColor: space.color }} />
        <Input.Input
          value={space.name}
          onChange={(event) => settings.changeSpace(space.id, { name: event.target.value })}
          className="h-8 min-w-0 flex-1"
          aria-label="Space name"
        />
        {space.default ? (
          <Badge.Badge variant="secondary">Default</Badge.Badge>
        ) : (
          <Button.Button size="xs" variant="ghost" onClick={() => settings.makeDefault(space.id)}>
            Make default
          </Button.Button>
        )}
        <Button.Button
          size="xs"
          variant="ghost"
          onClick={() => settings.changeSpace(space.id, { archived: !space.archived })}
        >
          {space.archived ? "Restore" : "Archive"}
        </Button.Button>
      </div>
      <label className="flex items-center gap-2 ps-6 text-xs text-muted-foreground">
        Work blocks go to
        <select
          value={space.calendar ?? ""}
          onChange={(event) =>
            settings.changeSpace(space.id, { calendar: event.target.value === "" ? null : Number(event.target.value) })
          }
          className="h-7 rounded-md border bg-background px-2 text-xs text-foreground"
        >
          <option value="">No calendar</option>
          {writable.map((calendar) => (
            <option key={calendar.id} value={calendar.id}>
              {calendar.name}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

export function AddSpace({ settings }: Props) {
  const [name, setName] = React.useState("")
  return (
    <form
      className="flex items-center gap-2 pt-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (name.trim() === "") return
        settings.addSpace(name.trim())
        setName("")
      }}
    >
      <Input.Input
        value={name}
        onChange={(event) => setName(event.target.value)}
        placeholder="New space"
        className="h-8 w-48"
      />
      <Button.Button size="sm" variant="outline" type="submit">
        <LucideReact.PlusIcon />
        Add space
      </Button.Button>
    </form>
  )
}

const connectionIcons: Record<Api.SourceConnectionEncoded["kind"], LucideReact.LucideIcon> = {
  outlook: LucideReact.CalendarIcon,
  google: LucideReact.CalendarDaysIcon,
  reclaim: LucideReact.CalendarSyncIcon,
  icloud: LucideReact.InboxIcon,
  github: LucideReact.GitBranchIcon
}

const stateTone: Record<Api.SourceConnectionEncoded["state"], string> = {
  connected: "bg-success-soft text-success",
  notConfigured: "bg-muted text-muted-foreground",
  failing: "bg-destructive/10 text-destructive",
  sample: "bg-muted text-muted-foreground"
}

const stateLabel: Record<Api.SourceConnectionEncoded["state"], string> = {
  connected: "Connected",
  notConfigured: "Not set up",
  failing: "Failing",
  sample: "Sample data"
}

function StateBadge({ state }: { readonly state: Api.SourceConnectionEncoded["state"] }) {
  return (
    <span
      className={Utils.cn("inline-flex h-5 items-center gap-1 rounded-full px-2 text-xs font-medium", stateTone[state])}
    >
      {state === "failing" && <LucideReact.TriangleAlertIcon className="size-3" />}
      {stateLabel[state]}
    </span>
  )
}

export function ConnectionRow({ settings, connection }: Props & { readonly connection: Api.SourceConnectionEncoded }) {
  const Icon = connectionIcons[connection.kind]
  const checking = settings.checking === connection.kind
  return (
    <div className="flex items-start gap-3 py-2 text-sm">
      <Icon className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="flex items-center gap-2">
          <span className="font-medium">{Settings.connectionNames[connection.kind]}</span>
          <StateBadge state={connection.state} />
        </span>
        <span
          className={Utils.cn("text-xs", connection.state === "failing" ? "text-destructive" : "text-muted-foreground")}
        >
          {connection.detail}
        </span>
        <span className="text-xs text-muted-foreground">{Settings.connectionUses[connection.kind]}</span>
      </span>
      {(connection.kind === "outlook" || connection.kind === "google" || connection.state === "failing") && (
        <Button.Button size="xs" variant="outline">
          Connect again
        </Button.Button>
      )}
      <Button.Button size="xs" variant="ghost" disabled={checking} onClick={() => settings.check(connection.kind)}>
        <LucideReact.RefreshCwIcon className={checking ? "animate-spin" : undefined} />
        Check
      </Button.Button>
    </div>
  )
}

export function AgentRow({ settings, agent }: Props & { readonly agent: Api.AgentEncoded }) {
  return (
    <div className={Utils.cn("flex items-center gap-3 py-2 text-sm", agent.archived && "opacity-50")}>
      <LucideReact.BotIcon className="size-4 text-muted-foreground" />
      <span className="font-medium">{agent.name}</span>
      <span className="font-mono text-xs text-muted-foreground">@{agent.slug}</span>
      <Button.Button size="xs" variant="ghost" className="ms-auto" onClick={() => settings.archiveAgent(agent.slug)}>
        {agent.archived ? "Restore" : "Archive"}
      </Button.Button>
    </div>
  )
}

export function ClientRow({ settings, client }: Props & { readonly client: Api.McpClientEncoded }) {
  return (
    <div className="flex items-center gap-3 py-2 text-sm">
      <LucideReact.PlugIcon className="size-4 text-muted-foreground" />
      <span className="grid min-w-0 flex-1">
        <span className="font-medium">{client.name}</span>
        <span className="text-xs text-muted-foreground">
          {client.scopes.join(", ")} · connected {client.connected.slice(0, 10)}
          {client.used !== null && ` · last active ${client.used.replace("T", " ")}`}
        </span>
      </span>
      <Button.Button size="xs" variant="ghost" className="text-destructive" onClick={() => settings.revoke(client.id)}>
        Revoke
      </Button.Button>
    </div>
  )
}
