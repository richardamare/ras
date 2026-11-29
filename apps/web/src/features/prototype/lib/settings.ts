import type * as Api from "@/lib/api/generated/types.gen"
import * as Sample from "@/features/prototype/lib/sample"

/* PROTOTYPE: invented calendars, connections, agents and MCP clients for the Settings page. */

/** A calendar can be synced yet kept off the calendar grid. */
export type Calendar = Api.CalendarEncoded & { readonly shown: boolean }

const extra: ReadonlyArray<Api.CalendarEncoded> = [
  { id: 5, name: "Birthdays", color: "oklch(70% 0.12 95)", writable: true, enabled: false },
  { id: 6, name: "Czech holidays", color: "oklch(62% 0.05 250)", writable: false, enabled: true }
]

export const calendars: ReadonlyArray<Calendar> = [...Sample.calendars, ...extra].map((calendar) => ({
  ...calendar,
  shown: calendar.id !== 6
}))

export const spaces: ReadonlyArray<Api.SpaceEncoded> = Sample.spaces

export const connections: ReadonlyArray<Api.SourceConnectionEncoded> = [
  { kind: "outlook", state: "connected", detail: "owner@work.example" },
  { kind: "google", state: "connected", detail: "owner@gmail.example" },
  { kind: "reclaim", state: "connected", detail: "owner@work.example" },
  { kind: "icloud", state: "failing", detail: "The app-specific password was refused on 27 Nov." },
  { kind: "github", state: "connected", detail: "owner/memory" }
]

export const connectionNames: Record<Api.SourceConnectionEncoded["kind"], string> = {
  outlook: "Outlook",
  google: "Google Calendar",
  reclaim: "Reclaim",
  icloud: "iCloud Mail",
  github: "GitHub memory"
}

export const connectionUses: Record<Api.SourceConnectionEncoded["kind"], string> = {
  outlook: "Reads and writes the Work and Consulting calendars",
  google: "Reads and writes the Personal and Birthdays calendars",
  reclaim: "Reads the habits and tasks Reclaim places",
  icloud: "Reads mail for agents to triage",
  github: "Keeps the memory agents write"
}

export const agents: ReadonlyArray<Api.AgentEncoded> = [
  { slug: "scheduler", name: "Scheduler", archived: false },
  { slug: "researcher", name: "Researcher", archived: false },
  { slug: "mailer", name: "Mail triage", archived: true }
]

export const clients: ReadonlyArray<Api.McpClientEncoded> = [
  {
    id: "c1",
    name: "Claude Desktop",
    scopes: ["read", "write"],
    connected: "2026-11-02T08:30",
    used: "2026-11-25T09:12"
  },
  { id: "c2", name: "Claude Code", scopes: ["read", "write"], connected: "2026-10-20T14:05", used: "2026-11-24T17:40" },
  { id: "c3", name: "ChatGPT", scopes: ["read"], connected: "2026-09-03T10:00", used: "2026-10-01T11:22" }
]
