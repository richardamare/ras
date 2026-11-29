import * as ReactRouter from "@tanstack/react-router"

import * as SettingsLayout from "@/features/settings/components/settings-layout"

export const Route = ReactRouter.createFileRoute("/_shell/settings")({
  component: SettingsLayout.SettingsLayout
})
