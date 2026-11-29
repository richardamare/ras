import * as ReactI18next from "react-i18next"

import * as Hours from "@/features/insights/lib/hours"
import * as Utils from "@/lib/utils"

/** Minutes as `h:mm`, with decimal hours beside them. */
export function Time({ minutes, className }: { readonly minutes: number; readonly className?: string }) {
  const { i18n } = ReactI18next.useTranslation("Insights")
  return (
    <span className={Utils.cn("inline-flex items-baseline gap-2 tabular-nums", className)}>
      <span>{Hours.clock(minutes)}</span>
      <span className="text-xs text-muted-foreground">{Hours.decimal(minutes, i18n.language)}</span>
    </span>
  )
}
