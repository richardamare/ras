import * as LucideReact from "lucide-react"
import * as NextThemes from "next-themes"
import * as ReactI18next from "react-i18next"

import * as IconButton from "@/components/icon-button"
import * as DropdownMenu from "@/components/ui/dropdown-menu"

export const ModeToggle = () => {
  const { t } = ReactI18next.useTranslation("translation")
  const { theme, setTheme } = NextThemes.useTheme()

  return (
    <DropdownMenu.DropdownMenu>
      <DropdownMenu.DropdownMenuTrigger asChild>
        <IconButton.IconButton label={t("theme")} className="size-10 text-muted-foreground">
          <LucideReact.SunIcon className="size-5 dark:hidden" aria-hidden />
          <LucideReact.MoonIcon className="hidden size-5 dark:block" aria-hidden />
        </IconButton.IconButton>
      </DropdownMenu.DropdownMenuTrigger>
      <DropdownMenu.DropdownMenuContent side="right" align="end">
        <DropdownMenu.DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          <DropdownMenu.DropdownMenuRadioItem value="light">
            <LucideReact.SunIcon className="size-4" aria-hidden />
            {t("themeLight")}
          </DropdownMenu.DropdownMenuRadioItem>
          <DropdownMenu.DropdownMenuRadioItem value="dark">
            <LucideReact.MoonIcon className="size-4" aria-hidden />
            {t("themeDark")}
          </DropdownMenu.DropdownMenuRadioItem>
          <DropdownMenu.DropdownMenuRadioItem value="system">
            <LucideReact.MonitorIcon className="size-4" aria-hidden />
            {t("themeSystem")}
          </DropdownMenu.DropdownMenuRadioItem>
        </DropdownMenu.DropdownMenuRadioGroup>
      </DropdownMenu.DropdownMenuContent>
    </DropdownMenu.DropdownMenu>
  )
}
