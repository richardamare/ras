import * as Prague from "@/lib/prague"

/** Minutes as `h:mm`, the exact time. */
export const clock = Prague.duration

/** Minutes as decimal hours, to two places, in the reader's language. */
export const decimal = (minutes: number, language: string) =>
  `${new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(minutes / 60)} h`

export const formats = ["clock", "decimal"] as const
export type Format = (typeof formats)[number]

/** A timesheet cell: `h:mm`, or bare decimal hours a spreadsheet in the reader's language reads as a number; empty for none. */
export const cell = (minutes: number, format: Format, language: string) => {
  if (minutes === 0) return ""
  if (format === "clock") return clock(minutes)
  return new Intl.NumberFormat(language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false
  }).format(minutes / 60)
}
