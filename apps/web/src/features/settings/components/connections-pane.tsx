import * as ReactQuery from "@tanstack/react-query"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"
import * as Sonner from "sonner"

import * as LoadingButton from "@/components/loading-button"
import * as Badge from "@/components/ui/badge"
import * as Button from "@/components/ui/button"
import * as Skeleton from "@/components/ui/skeleton"
import * as SettingsSection from "@/features/settings/components/settings-section"
import * as Connections from "@/features/settings/lib/connections"
import * as Work from "@/features/tasks/lib/work"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"
import type * as Api from "@/lib/api/generated/types.gen"

type Kind = Api.SourceConnectionEncoded["kind"]
type State = Api.SourceConnectionEncoded["state"]

const icons: Record<Kind, LucideReact.LucideIcon> = {
  outlook: LucideReact.CalendarIcon,
  google: LucideReact.CalendarDaysIcon,
  reclaim: LucideReact.CalendarSyncIcon,
  icloud: LucideReact.InboxIcon,
  github: LucideReact.GitBranchIcon
}

const badges: Record<State, "secondary" | "outline" | "destructive"> = {
  connected: "secondary",
  notConfigured: "outline",
  failing: "destructive",
  sample: "outline"
}

/** The sign-in each account ras holds its own tokens to starts with. */
const connects = {
  outlook: Queries.globalConnectGraphMutation,
  google: Queries.globalConnectGoogleMutation
} as const

function ConnectAccount({ kind, connected }: { kind: keyof typeof connects; connected: boolean }) {
  const { t } = ReactI18next.useTranslation("Settings")
  const connect = ReactQuery.useMutation({
    ...connects[kind](),
    onSuccess: (result) => window.location.assign(result.url),
    onError: (error) => Sonner.toast.error(Work.reasonOf(error) ?? t("failed"))
  })
  return (
    <Button.Button size="sm" variant="outline" disabled={connect.isPending} onClick={() => connect.mutate({})}>
      {t(connected ? "connections.reconnect" : "connections.connect")}
    </Button.Button>
  )
}

/** One outside system with its state; a check writes what it found into the list every category reads. */
export function ConnectionRow({ connection }: { connection: Api.SourceConnectionEncoded }) {
  const { t } = ReactI18next.useTranslation("Settings")
  const client = ReactQuery.useQueryClient()
  const check = ReactQuery.useMutation({
    ...Queries.globalCheckConnectionMutation(),
    onSuccess: (checked) =>
      client.setQueryData<ReadonlyArray<Api.SourceConnectionEncoded>>(
        Queries.globalConnectionsQueryKey(),
        (connections) => (connections === undefined ? undefined : Connections.withChecked(connections, checked))
      ),
    onError: (error) => Sonner.toast.error(Work.reasonOf(error) ?? t("failed"))
  })
  const Icon = icons[connection.kind]

  return (
    <SettingsSection.Row>
      <Icon className="size-4 text-muted-foreground" aria-hidden="true" />
      <span className="font-medium">{t(`connections.kind.${connection.kind}`)}</span>
      <Badge.Badge variant={badges[connection.state]}>{t(`connections.state.${connection.state}`)}</Badge.Badge>
      <span className="ms-auto flex items-center gap-2">
        {(connection.kind === "outlook" || connection.kind === "google") && connection.state !== "sample" && (
          <ConnectAccount kind={connection.kind} connected={connection.state !== "notConfigured"} />
        )}
        {connection.state !== "sample" && connection.state !== "notConfigured" && (
          <LoadingButton.LoadingButton
            size="sm"
            variant="ghost"
            loading={check.isPending}
            onClick={() => check.mutate({ path: { kind: connection.kind } })}
          >
            {!check.isPending && <LucideReact.RefreshCwIcon />}
            {t("connections.check")}
          </LoadingButton.LoadingButton>
        )}
      </span>
      {connection.detail !== null && (
        <p
          className={`basis-full text-xs break-words ${connection.state === "failing" ? "text-destructive" : "text-muted-foreground"}`}
        >
          {connection.detail}
        </p>
      )}
    </SettingsSection.Row>
  )
}

export function ConnectionsPane() {
  const { t } = ReactI18next.useTranslation("Settings")
  const connections = ReactQuery.useQuery(Queries.globalConnectionsOptions())

  if (connections.isPending) return <Skeleton.Skeleton className="h-24" />
  return (
    <SettingsSection.List label={t("connections.title")}>
      {(connections.data ?? []).map((connection) => (
        <ConnectionRow key={connection.kind} connection={connection} />
      ))}
    </SettingsSection.List>
  )
}
