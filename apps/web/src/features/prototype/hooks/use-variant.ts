import * as React from "react"
import * as Nuqs from "nuqs"

import * as Pages from "@/features/prototype/lib/pages"

export const params = {
  page: Nuqs.parseAsStringLiteral(Pages.pages).withDefault("calendar"),
  variant: Nuqs.parseAsString.withDefault("A")
}

/** PROTOTYPE: the page and variant in the URL; the left and right arrow keys cycle the page's variants. */
export const useVariant = () => {
  const [{ page, variant }, setUrl] = Nuqs.useQueryStates(params)
  const names = Pages.variantsOf[page]
  const keys = Object.keys(names)
  const current = keys.includes(variant) ? variant : (keys[0] ?? "A")

  const cycle = React.useCallback(
    (by: number) => {
      const index = (keys.indexOf(current) + by + keys.length) % keys.length
      void setUrl({ variant: keys[index] ?? "A" })
    },
    [keys, current, setUrl]
  )

  React.useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target
      if (target instanceof HTMLElement && target.closest("input, textarea, [contenteditable]") !== null) return
      if (event.key === "ArrowLeft") cycle(-1)
      if (event.key === "ArrowRight") cycle(1)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [cycle])

  return {
    page,
    variant: current,
    keys,
    name: names[current] ?? "",
    cycle,
    go: (next: Pages.Page) => void setUrl({ page: next, variant: null })
  }
}
