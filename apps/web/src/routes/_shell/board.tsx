import * as ReactRouter from "@tanstack/react-router"

export const Route = ReactRouter.createFileRoute("/_shell/board")({
  beforeLoad: () => {
    throw ReactRouter.redirect({ to: "/tasks", replace: true })
  }
})
