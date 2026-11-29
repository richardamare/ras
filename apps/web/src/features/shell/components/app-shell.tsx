import * as React from "react"
import * as ReactRouter from "@tanstack/react-router"
import * as ReactI18next from "react-i18next"

import * as PageLoader from "@/components/page-loader"
import * as AppHeader from "@/features/shell/components/app-header"
import * as EnvironmentBanner from "@/features/shell/components/environment-banner"
import * as ModalProvider from "@/features/shell/components/modal-provider"
import * as Rail from "@/features/shell/components/rail"
import * as SignIn from "@/features/shell/components/sign-in"
import * as Auth from "@/lib/auth"

/** The console behind the owner's session; without one it shows the sign-in in place, so the URL survives. */
export const AppShell = () => {
  const { t } = ReactI18next.useTranslation("@App")
  const { data: session, isPending } = Auth.authClient.useSession()

  React.useEffect(() => {
    document.title = t("name")
  }, [t])

  if (isPending) return <PageLoader.PageLoader />
  if (session === null) return <SignIn.SignIn />

  return (
    // Every link in the height chain needs `min-h-0`, or the overflow escapes `main` to the window.
    <div className="flex h-svh flex-col">
      <EnvironmentBanner.EnvironmentBanner className="shrink-0" />
      <div className="flex min-h-0 flex-1">
        <Rail.Rail />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <AppHeader.AppHeader />
          <main className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto p-4">
            <React.Suspense fallback={<PageLoader.PageLoader />}>
              <ReactRouter.Outlet />
            </React.Suspense>
          </main>
        </div>
      </div>
      <ModalProvider.ModalProvider />
    </div>
  )
}
