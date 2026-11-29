import * as ReactRouter from "@tanstack/react-router"
import * as Nuqs from "nuqs"

import * as PrototypePage from "@/features/prototype/components/prototype-page"
import * as UseVariant from "@/features/prototype/hooks/use-variant"

/** PROTOTYPE, throwaway: served by the dev server only; a production build sends the address to the console. */
export const Route = ReactRouter.createFileRoute("/prototype")({
  validateSearch: Nuqs.createStandardSchemaV1(UseVariant.params, { partialOutput: true }),
  component: import.meta.env.DEV ? PrototypePage.PrototypePage : () => <ReactRouter.Navigate to="/" />
})
