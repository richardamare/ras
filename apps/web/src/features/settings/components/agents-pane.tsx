import * as React from "react"
import * as ReactQuery from "@tanstack/react-query"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"

import * as Badge from "@/components/ui/badge"
import * as Button from "@/components/ui/button"
import * as Input from "@/components/ui/input"
import * as SettingsSection from "@/features/settings/components/settings-section"
import * as UseSettle from "@/features/settings/hooks/use-settle"
import * as Queries from "@/lib/api/generated/@tanstack/react-query.gen"

export function AgentsPane() {
  const { t } = ReactI18next.useTranslation("Settings")
  const settle = UseSettle.useSettle()
  const agents = ReactQuery.useQuery(Queries.globalAgentsOptions())
  const add = ReactQuery.useMutation({ ...Queries.globalAddAgentMutation(), ...settle })
  const archive = ReactQuery.useMutation({ ...Queries.globalArchiveAgentMutation(), ...settle })
  const [slug, setSlug] = React.useState("")
  const [name, setName] = React.useState("")

  return (
    <>
      {agents.data?.length === 0 && <p className="text-sm text-muted-foreground">{t("agents.none")}</p>}
      <SettingsSection.List label={t("agents.title")}>
        {(agents.data ?? []).map((agent) => (
          <SettingsSection.Row key={agent.slug} muted={agent.archived}>
            <LucideReact.BotIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="font-medium">{agent.name}</span>
            <code className="text-xs text-muted-foreground">{agent.slug}</code>
            {agent.archived ? (
              <Badge.Badge variant="outline" className="ms-auto">
                {t("agents.archived")}
              </Badge.Badge>
            ) : (
              <Button.Button
                size="sm"
                variant="ghost"
                className="ms-auto"
                onClick={() => archive.mutate({ path: { slug: agent.slug } })}
              >
                <LucideReact.ArchiveIcon />
                {t("agents.archive")}
              </Button.Button>
            )}
          </SettingsSection.Row>
        ))}
      </SettingsSection.List>
      <form
        className="flex flex-wrap items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          add.mutate(
            { body: { slug: slug.trim(), name: name.trim() } },
            {
              onSuccess: () => {
                setSlug("")
                setName("")
              }
            }
          )
        }}
      >
        <Input.Input
          placeholder={t("agents.slug")}
          aria-label={t("agents.slug")}
          value={slug}
          onChange={(event) => setSlug(event.target.value.toLowerCase())}
          className="max-w-40"
        />
        <Input.Input
          placeholder={t("agents.name")}
          aria-label={t("agents.name")}
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="max-w-56"
        />
        <Button.Button
          type="submit"
          variant="outline"
          disabled={slug.trim() === "" || name.trim() === "" || add.isPending}
        >
          <LucideReact.PlusIcon />
          {t("agents.add")}
        </Button.Button>
      </form>
    </>
  )
}
