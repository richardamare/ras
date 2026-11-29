import * as React from "react"

import * as Settings from "@/features/prototype/lib/settings"
import type * as Api from "@/lib/api/generated/types.gen"

/** PROTOTYPE: the Settings sample and every change the page makes to it, held in memory. */
export const useSettingsSample = () => {
  const [calendars, setCalendars] = React.useState(Settings.calendars)
  const [spaces, setSpaces] = React.useState(Settings.spaces)
  const [connections, setConnections] = React.useState(Settings.connections)
  const [agents, setAgents] = React.useState(Settings.agents)
  const [clients, setClients] = React.useState(Settings.clients)
  const [checking, setChecking] = React.useState<Api.SourceConnectionEncoded["kind"] | null>(null)

  const changeCalendar = (id: number, change: Partial<Pick<Settings.Calendar, "enabled" | "shown">>) =>
    setCalendars((all) => all.map((one) => (one.id === id ? { ...one, ...change } : one)))
  const changeSpace = (id: string, change: Partial<Api.SpaceEncoded>) =>
    setSpaces((all) => all.map((one) => (one.id === id ? { ...one, ...change } : one)))

  return {
    calendars,
    spaces,
    connections,
    agents,
    clients,
    checking,
    changeCalendar,
    changeSpace,
    makeDefault: (id: string) => setSpaces((all) => all.map((one) => ({ ...one, default: one.id === id }))),
    addSpace: (name: string) =>
      setSpaces((all) => [
        ...all,
        {
          id: `space-${all.length}`,
          name,
          color: "oklch(60% 0.1 200)",
          position: all.length,
          calendar: null,
          default: false,
          archived: false
        }
      ]),
    check: (kind: Api.SourceConnectionEncoded["kind"]) => {
      setChecking(kind)
      setTimeout(() => {
        setConnections((all) =>
          all.map((one) =>
            one.kind === kind && one.state === "failing" ? { ...one, detail: `${one.detail} Still failing.` } : one
          )
        )
        setChecking(null)
      }, 900)
    },
    archiveAgent: (slug: string) =>
      setAgents((all) => all.map((one) => (one.slug === slug ? { ...one, archived: !one.archived } : one))),
    revoke: (id: string) => setClients((all) => all.filter((one) => one.id !== id)),
    failing: connections.filter((one) => one.state === "failing").length
  }
}

export type SettingsSample = ReturnType<typeof useSettingsSample>
