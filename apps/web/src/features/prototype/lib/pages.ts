/* PROTOTYPE: the pages the prototype draws, and the variants of each. */

export const pages = ["calendar", "tasks", "insights", "settings"] as const
export type Page = (typeof pages)[number]

export const variantsOf: Record<Page, Record<string, string>> = {
  calendar: { A: "Workbench: grid with a permanent side panel" },
  tasks: { A: "List: rows grouped by project, each with its time in the calendar" },
  insights: { A: "Report and timesheet over one period" },
  settings: { A: "Panes, with the week beside calendars and spaces" }
}
