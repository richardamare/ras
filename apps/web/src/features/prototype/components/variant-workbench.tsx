import * as React from "react"
import * as LucideReact from "lucide-react"

import * as IconButton from "@/components/icon-button"
import * as Button from "@/components/ui/button"
import * as Bits from "@/features/prototype/components/bits"
import * as DayGrid from "@/features/prototype/components/day-grid"
import * as ItemDetail from "@/features/prototype/components/item-detail"
import * as Rail from "@/features/prototype/components/rail"
import type * as UsePrototypeWeek from "@/features/prototype/hooks/use-prototype-week"
import * as Week from "@/features/prototype/lib/week"

/*
 * PROTOTYPE, variant A. The week grid never leaves the screen. A narrow rail holds the few other pages, and a
 * permanent panel on the right is where tasks wait to be planned and where a selected item opens.
 */

const tabs = ["Plan", "Inbox", "Review"] as const

export function VariantWorkbench({
  week,
  nav
}: {
  readonly week: UsePrototypeWeek.PrototypeWeek
  readonly nav: Rail.Nav
}) {
  const [tab, setTab] = React.useState<(typeof tabs)[number]>("Plan")
  const toPlan = Week.toPlan(week.tasks, week.blocks, week.now)
  const dueThisWeek = toPlan.filter((task) => task.deadline !== null)
  const undated = toPlan.filter((task) => task.deadline === null)
  const inbox = Week.inbox(week.tasks)
  const review = Week.inReview(week.tasks)
  const invitations = Week.toAnswer(week.events)
  const counts = { Plan: toPlan.length, Inbox: inbox.length + invitations.length, Review: review.length }
  const totals = week.days
    .map((day) => Week.load(week.events, week.blocks, day, week.now))
    .reduce((sum, one) => ({ meetings: sum.meetings + one.meetings, work: sum.work + one.work }), {
      meetings: 0,
      work: 0
    })

  return (
    <div className="flex h-full bg-background">
      <Rail.Rail nav={nav} />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b px-3">
          <div className="flex items-center gap-1">
            <IconButton.IconButton label="Previous week" variant="outline">
              <LucideReact.ChevronLeftIcon />
            </IconButton.IconButton>
            <Button.Button variant="outline">Today</Button.Button>
            <IconButton.IconButton label="Next week" variant="outline">
              <LucideReact.ChevronRightIcon />
            </IconButton.IconButton>
          </div>
          <h1 className="text-lg font-semibold">
            {Week.dayName(week.today, { month: "long" })}{" "}
            <span className="font-normal text-muted-foreground">{week.today.slice(0, 4)}</span>
          </h1>
          <span className="text-xs text-muted-foreground tabular-nums">
            {Week.span(totals.work)} work · {Week.span(totals.meetings)} meetings this week
          </span>
          <Bits.RunningPill week={week} className="ms-auto max-w-80" />
          <div className="flex rounded-md border p-0.5">
            {["Day", "Week", "Month"].map((view) => (
              <Button.Button key={view} size="sm" variant={view === "Week" ? "secondary" : "ghost"}>
                {view}
              </Button.Button>
            ))}
          </div>
        </header>
        <DayGrid.DayGrid week={week} days={week.days} />
      </div>

      <aside className="flex w-80 shrink-0 flex-col border-s bg-sidebar">
        {week.selected === null ? (
          <>
            <div className="flex h-14 shrink-0 items-center gap-1 border-b px-2">
              {tabs.map((one) => (
                <Button.Button
                  key={one}
                  size="sm"
                  variant={one === tab ? "secondary" : "ghost"}
                  onClick={() => setTab(one)}
                >
                  {one}
                  <span className="text-xs text-muted-foreground tabular-nums">{counts[one]}</span>
                </Button.Button>
              ))}
              <IconButton.IconButton label="New task" className="ms-auto">
                <LucideReact.PlusIcon />
              </IconButton.IconButton>
            </div>
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-3">
              {tab === "Plan" && (
                <>
                  <p className="text-xs text-muted-foreground">Drag a task onto the grid to plan a work block.</p>
                  <section className="grid gap-1.5">
                    <Bits.SectionTitle count={dueThisWeek.length}>Due this week</Bits.SectionTitle>
                    {dueThisWeek.map((task) => (
                      <Bits.TaskCard key={task.id} week={week} task={task} />
                    ))}
                  </section>
                  <section className="grid gap-1.5">
                    <Bits.SectionTitle count={undated.length}>No deadline</Bits.SectionTitle>
                    {undated.map((task) => (
                      <Bits.TaskCard key={task.id} week={week} task={task} />
                    ))}
                  </section>
                </>
              )}
              {tab === "Inbox" && (
                <>
                  <section className="grid gap-1.5">
                    <Bits.SectionTitle count={invitations.length}>Invitations to answer</Bits.SectionTitle>
                    {invitations.map((event) => (
                      <Bits.InvitationRow key={event.id} week={week} event={event} />
                    ))}
                  </section>
                  <section className="grid gap-1.5">
                    <Bits.SectionTitle count={inbox.length}>Captured, not sorted</Bits.SectionTitle>
                    {inbox.map((task) => (
                      <Bits.TaskCard key={task.id} week={week} task={task} />
                    ))}
                  </section>
                </>
              )}
              {tab === "Review" && (
                <section className="grid gap-1.5">
                  <Bits.SectionTitle count={review.length}>Agents wait for you</Bits.SectionTitle>
                  {review.map((task) => (
                    <Bits.TaskCard key={task.id} week={week} task={task} />
                  ))}
                </section>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="flex h-14 shrink-0 items-center gap-1 border-b px-2">
              <Button.Button size="sm" variant="ghost" onClick={() => week.select(null)}>
                <LucideReact.ArrowLeftIcon />
                Back to {tab.toLowerCase()}
              </Button.Button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <ItemDetail.ItemDetail week={week} />
            </div>
          </>
        )}
      </aside>
    </div>
  )
}
