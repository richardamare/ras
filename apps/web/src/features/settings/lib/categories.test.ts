import * as Vitest from "vitest"

import * as Categories from "@/features/settings/lib/categories"

Vitest.describe("the settings categories", () => {
  Vitest.it("opens the category an address names, and the overview at /settings", () => {
    Vitest.expect(Categories.fromSegment("calendars")).toBe("calendars")
    Vitest.expect(Categories.fromSegment("connections")).toBe("connections")
    Vitest.expect(Categories.fromSegment(undefined)).toBe("overview")
  })

  Vitest.it("gives the overview no segment, so its address is /settings", () => {
    Vitest.expect(Categories.toSegment("overview")).toBeUndefined()
    Vitest.expect(Categories.toSegment("spaces")).toBe("spaces")
  })

  Vitest.it("tells a category from any other segment", () => {
    Vitest.expect(Categories.isCategory("agents")).toBe(true)
    Vitest.expect(Categories.isCategory("general")).toBe(false)
  })

  Vitest.it("shows the week beside Calendars and Spaces only", () => {
    Vitest.expect(Categories.categories.filter(Categories.drawsTheWeek)).toEqual(["calendars", "spaces"])
  })
})
