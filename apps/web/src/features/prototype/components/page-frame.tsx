import type * as React from "react"
import * as LucideReact from "lucide-react"

import * as IconButton from "@/components/icon-button"
import * as Bits from "@/features/prototype/components/bits"
import * as ItemDetail from "@/features/prototype/components/item-detail"
import * as Rail from "@/features/prototype/components/rail"
import type * as UsePrototypeWeek from "@/features/prototype/hooks/use-prototype-week"

/*
 * PROTOTYPE: the chosen shell around every page but the calendar: the rail, a header with the running block, and
 * the side panel the calendar uses, which opens here when a task or an event is selected.
 */

export function PageFrame({
  week,
  nav,
  title,
  toolbar,
  children
}: {
  readonly week: UsePrototypeWeek.PrototypeWeek
  readonly nav: Rail.Nav
  readonly title: string
  readonly toolbar?: React.ReactNode
  readonly children: React.ReactNode
}) {
  return (
    <div className="flex h-full bg-background">
      <Rail.Rail nav={nav} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b px-4">
          <h1 className="text-lg font-semibold">{title}</h1>
          {toolbar}
          <Bits.RunningPill week={week} className="ms-auto max-w-80" />
          <IconButton.IconButton label="New task" variant="outline">
            <LucideReact.PlusIcon />
          </IconButton.IconButton>
        </header>
        <div className="flex min-h-0 flex-1 flex-col">{children}</div>
      </div>
      {week.selected !== null && (
        <aside className="flex w-80 shrink-0 flex-col border-s bg-sidebar">
          <div className="flex h-14 shrink-0 items-center justify-end border-b px-2">
            <IconButton.IconButton label="Close" onClick={() => week.select(null)}>
              <LucideReact.XIcon />
            </IconButton.IconButton>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            <ItemDetail.ItemDetail week={week} />
          </div>
        </aside>
      )}
    </div>
  )
}
