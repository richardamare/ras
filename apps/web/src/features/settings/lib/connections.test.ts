import * as Vitest from "vitest"

import * as Connections from "@/features/settings/lib/connections"
import type * as Api from "@/lib/api/generated/types.gen"

const outlook: Api.SourceConnectionEncoded = { kind: "outlook", state: "connected", detail: "owner@example.com" }
const github: Api.SourceConnectionEncoded = { kind: "github", state: "connected", detail: null }

Vitest.describe("the connections", () => {
  Vitest.it("picks the failing ones", () => {
    const failing: Api.SourceConnectionEncoded = { kind: "reclaim", state: "failing", detail: "401" }
    Vitest.expect(Connections.failing([outlook, failing, github])).toEqual([failing])
  })

  Vitest.it("puts a checked connection in place of the one of its kind", () => {
    const checked: Api.SourceConnectionEncoded = { kind: "outlook", state: "failing", detail: "The token expired." }
    Vitest.expect(Connections.withChecked([outlook, github], checked)).toEqual([checked, github])
  })
})
