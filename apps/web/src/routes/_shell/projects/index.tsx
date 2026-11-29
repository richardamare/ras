import * as ReactRouter from "@tanstack/react-router"

export const Route = ReactRouter.createFileRoute("/_shell/projects/")({
  beforeLoad: () => {
    throw ReactRouter.redirect({ to: "/tasks", replace: true })
  }
})
