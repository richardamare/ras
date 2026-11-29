import * as React from "react"

import * as Button from "@/components/ui/button"
import * as Controls from "@/features/prototype/components/insights-controls"
import * as InsightsReport from "@/features/prototype/components/insights-report"
import * as InsightsTimesheet from "@/features/prototype/components/insights-timesheet"
import * as PageFrame from "@/features/prototype/components/page-frame"
import type * as Rail from "@/features/prototype/components/rail"
import * as UseInsightsPeriod from "@/features/prototype/hooks/use-insights-period"
import type * as UsePrototypeWeek from "@/features/prototype/hooks/use-prototype-week"
import * as Insights from "@/features/prototype/lib/insights"

/*
 * PROTOTYPE: the Insights page. One period and one set of counted calendars, read either as the report or as the
 * timesheet; switching between them keeps both.
 */

const views = ["Report", "Timesheet"] as const

export function InsightsPage({ week, nav }: { readonly week: UsePrototypeWeek.PrototypeWeek; readonly nav: Rail.Nav }) {
  const period = UseInsightsPeriod.useInsightsPeriod("week")
  const [view, setView] = React.useState<(typeof views)[number]>("Report")

  return (
    <PageFrame.PageFrame
      week={week}
      nav={nav}
      title="Insights"
      toolbar={
        <>
          <div className="flex rounded-md border p-0.5">
            {views.map((one) => (
              <Button.Button
                key={one}
                size="sm"
                variant={one === view ? "secondary" : "ghost"}
                onClick={() => setView(one)}
              >
                {one}
              </Button.Button>
            ))}
          </div>
          <Controls.PeriodNav period={period} kinds={Insights.kinds} />
        </>
      }
    >
      <div className="shrink-0 border-b px-5 py-2">
        <Controls.CalendarChips period={period} />
      </div>
      {view === "Report" ? (
        <InsightsReport.ReportView week={week} period={period} />
      ) : (
        <InsightsTimesheet.TimesheetView week={week} period={period} />
      )}
    </PageFrame.PageFrame>
  )
}
