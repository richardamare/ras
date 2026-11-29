import * as LucideReact from "lucide-react"

import * as IconButton from "@/components/icon-button"
import type * as Pages from "@/features/prototype/lib/pages"
import * as RasMark from "@/features/shell/components/ras-mark"
import * as Utils from "@/lib/utils"

/* PROTOTYPE: the narrow rail of the chosen shell. */

export type Nav = { readonly page: Pages.Page; readonly go: (page: Pages.Page) => void }

const entries: ReadonlyArray<{ label: string; icon: LucideReact.LucideIcon; page: Pages.Page }> = [
  { label: "Calendar", icon: LucideReact.CalendarDaysIcon, page: "calendar" },
  { label: "Tasks", icon: LucideReact.ListTodoIcon, page: "tasks" },
  { label: "Insights", icon: LucideReact.ChartColumnIcon, page: "insights" },
  { label: "Settings", icon: LucideReact.SettingsIcon, page: "settings" }
]

export function Rail({ nav }: { readonly nav: Nav }) {
  return (
    <nav className="flex w-14 shrink-0 flex-col items-center gap-1 border-e bg-sidebar py-3">
      <RasMark.RasMark className="mb-3 size-7" />
      {entries.map((entry) => {
        const active = entry.page === nav.page
        return (
          <IconButton.IconButton
            key={entry.label}
            label={entry.label}
            variant={active ? "secondary" : "ghost"}
            className={Utils.cn("size-10", active && "text-primary")}
            onClick={() => nav.go(entry.page)}
          >
            <entry.icon className="size-5" />
          </IconButton.IconButton>
        )
      })}
    </nav>
  )
}
