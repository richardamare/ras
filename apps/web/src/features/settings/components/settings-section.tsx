import type * as React from "react"

import * as Utils from "@/lib/utils"

/** The rows of one category, one under another in a card. */
export function List({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <ul aria-label={label} className="divide-y rounded-xl border bg-card px-4 empty:hidden">
      {children}
    </ul>
  )
}

export function Row({ children, muted = false }: { children: React.ReactNode; muted?: boolean }) {
  return (
    <li className={Utils.cn("flex flex-wrap items-center gap-3 py-2 text-sm", muted && "opacity-60")}>{children}</li>
  )
}
