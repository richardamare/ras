import * as ReactRouter from "@tanstack/react-router"
import * as LucideReact from "lucide-react"
import * as ReactI18next from "react-i18next"

import * as Button from "@/components/ui/button"
import * as Tooltip from "@/components/ui/tooltip"
import * as ModeToggle from "@/features/shell/components/mode-toggle"
import * as RasMark from "@/features/shell/components/ras-mark"
import * as UserMenu from "@/features/shell/components/user-menu"
import * as Utils from "@/lib/utils"

const pages = [
  { to: "/", path: "/", key: "calendar", icon: LucideReact.CalendarDaysIcon },
  { to: "/tasks", path: "/tasks", key: "tasks", icon: LucideReact.ListTodoIcon },
  { to: "/insights", path: "/insights", key: "insights", icon: LucideReact.ChartColumnIcon },
  { to: "/settings/{-$category}", path: "/settings", key: "settings", icon: LucideReact.SettingsIcon }
] as const

/** The four pages as icons down the left edge, the open one marked, with the account and the theme at its foot. */
export const Rail = () => {
  const { t } = ReactI18next.useTranslation("@Rail")
  const pathname = ReactRouter.useRouterState({ select: (state) => state.location.pathname })

  return (
    <nav aria-label={t("label")} className="flex w-14 shrink-0 flex-col items-center gap-1 border-e bg-sidebar py-3">
      <RasMark.RasMark className="mb-3 size-7 text-primary" />
      {pages.map((page) => {
        const active = page.path === "/" ? pathname === "/" : pathname.startsWith(page.path)
        const label = t(page.key)
        return (
          <Tooltip.Tooltip key={page.to}>
            <Tooltip.TooltipTrigger asChild>
              <Button.Button
                asChild
                size="icon"
                variant={active ? "secondary" : "ghost"}
                className={Utils.cn("size-10", active ? "text-primary" : "text-muted-foreground")}
              >
                <ReactRouter.Link
                  to={page.to}
                  activeOptions={{ exact: page.to === "/" }}
                  aria-label={label}
                  aria-current={active ? "page" : undefined}
                >
                  <page.icon className="size-5" />
                </ReactRouter.Link>
              </Button.Button>
            </Tooltip.TooltipTrigger>
            <Tooltip.TooltipContent side="right">{label}</Tooltip.TooltipContent>
          </Tooltip.Tooltip>
        )
      })}
      <div className="mt-auto flex flex-col items-center gap-1">
        <ModeToggle.ModeToggle />
        <UserMenu.UserMenu />
      </div>
    </nav>
  )
}
