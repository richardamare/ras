import * as RunningBlock from "@/features/tasks/components/running-block"

export const AppHeader = () => (
  <header className="flex h-12 shrink-0 items-center gap-3 border-b bg-background px-4">
    <RunningBlock.RunningBlock className="ms-auto max-w-96" />
  </header>
)
