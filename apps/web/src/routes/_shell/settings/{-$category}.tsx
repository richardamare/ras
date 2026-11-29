import * as ReactRouter from "@tanstack/react-router"

import * as SettingsPage from "@/features/settings/components/settings-page"
import * as Categories from "@/features/settings/lib/categories"

export const Route = ReactRouter.createFileRoute("/_shell/settings/{-$category}")({
  beforeLoad: ({ params }) => {
    if (params.category !== undefined && !Categories.isCategory(params.category))
      throw ReactRouter.redirect({ to: "/settings/{-$category}", params: { category: undefined }, replace: true })
  },
  component: SettingsPage.SettingsPage
})
