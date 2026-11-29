import * as ReactQuery from "@tanstack/react-query"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"

import * as Button from "@/components/ui/button"
import * as SettingsSection from "@/features/settings/components/settings-section"
import * as UseSettle from "@/features/settings/hooks/use-settle"
import * as UseConfirmDialog from "@/hooks/use-confirm-dialog"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"

export function ClientsPane() {
  const { t } = ReactI18next.useTranslation("Settings")
  const settle = UseSettle.useSettle()
  const clients = ReactQuery.useQuery(Queries.globalClientsOptions())
  const confirmDialog = UseConfirmDialog.useConfirmDialog()
  const revoke = ReactQuery.useMutation({ ...Queries.globalRevokeClientMutation(), ...settle })

  return (
    <>
      {clients.data?.length === 0 && <p className="text-sm text-muted-foreground">{t("clients.none")}</p>}
      <SettingsSection.List label={t("clients.title")}>
        {(clients.data ?? []).map((client) => (
          <SettingsSection.Row key={client.id}>
            <LucideReact.PlugIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="font-medium">{client.name}</span>
            <span className="text-xs text-muted-foreground">
              {t("clients.connected", { at: client.connected.replace("T", " ") })}
              {client.used !== null && ` · ${t("clients.used", { at: client.used.replace("T", " ") })}`}
            </span>
            <Button.Button
              size="sm"
              variant="ghost"
              className="ms-auto text-destructive"
              onClick={() =>
                confirmDialog.open({
                  title: t("clients.revokeTitle", { name: client.name }),
                  description: t("clients.revokeDescription"),
                  confirmLabel: t("clients.revoke"),
                  cancelLabel: t("clients.keep"),
                  destructive: true,
                  onConfirm: () => revoke.mutate({ path: { id: client.id } })
                })
              }
            >
              {t("clients.revoke")}
            </Button.Button>
          </SettingsSection.Row>
        ))}
      </SettingsSection.List>
    </>
  )
}
