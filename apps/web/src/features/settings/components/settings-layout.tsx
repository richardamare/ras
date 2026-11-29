import * as ReactRouter from "@tanstack/react-router"
import * as ReactI18next from "react-i18next"

import * as Utils from "@/lib/utils"

const parts = [
  { to: "/settings", key: "general" },
  { to: "/settings/calendars", key: "calendars" },
  { to: "/settings/connections", key: "connections" }
] as const

/** The Settings title and a tab for each of its parts above the open one. */
export function SettingsLayout() {
  const { t } = ReactI18next.useTranslation("Settings")
  const pathname = ReactRouter.useRouterState({ select: (state) => state.location.pathname })

  return (
    <div className="grid max-w-4xl gap-4">
      <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
      <nav aria-label={t("parts.label")} className="flex gap-1 border-b">
        {parts.map((part) => {
          const active = pathname === part.to
          return (
            <ReactRouter.Link
              key={part.to}
              to={part.to}
              activeOptions={{ exact: true }}
              aria-current={active ? "page" : undefined}
              className={Utils.cn(
                "-mb-px border-b-2 px-3 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
                active
                  ? "border-primary text-foreground"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              )}
            >
              {t(`parts.${part.key}`)}
            </ReactRouter.Link>
          )
        })}
      </nav>
      <ReactRouter.Outlet />
    </div>
  )
}
