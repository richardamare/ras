# ras

ras is the owner's personal assistant: it plans work into calendars, tracks the time it takes, and reads mail and memory on the owner's behalf.

## Language

**Calendar**:
One calendar ras shows, such as a calendar of the Outlook or Google account connected to ras, or a read-only one shared into it.
_Avoid_: Space (a space has a calendar, it is not one)

**Space**:
An area work belongs to, such as personal or a client, holding its projects and tasks. Each space writes its work blocks to one calendar.
_Avoid_: Calendar, workspace

**Work block**:
A stretch of time worked or planned on one task, kept as an event in its space's calendar.
_Avoid_: Worklog, time entry

**Remaining time**:
A task's estimate minus the time spent and the time already planned in its work blocks: the time still to find in the calendar. A task without an estimate has none.
_Avoid_: Time left, unplanned time

**Replica**:
The copy of the database Litestream keeps in a Cloud Storage bucket, which every start restores from and every write reaches.
_Avoid_: Backup (a backup is a full copy taken at one moment)

**Insights**:
The statistics of the time the events of the calendars the owner picks take per week, month and calendar quarter: the time already taken, and beside it the time still planned. The owner reads them as the report or as the timesheet.
_Avoid_: Calendar insights, calendar stats, dashboard

**Report**:
Insights read as figures: the time taken and still planned beside the previous period's, a chart of the period's days, weeks or months stacked by calendar, the breakdowns, and the loose ends.
_Avoid_: Dashboard, summary, overview

**Timesheet**:
Insights read as a table: the time each project, task and meeting took in a period, against the period's days, weeks or months, with totals both ways.
_Avoid_: Time report, worklog

**Panel**:
The column beside the calendar's grid. Its tabs Plan, Inbox and Review list what waits on the owner, and a selected event or work block opens there in their place.
_Avoid_: Drawer, sidebar, planner

**Remaining time**:
A task's estimate minus the time spent on it and the time its work blocks already plan. A task without an estimate has none.
_Avoid_: Time left to plan, unplanned time

**Loose end**:
Something the owner still has to tie up, listed in the report: an invitation never answered, a draft never confirmed, an open task past its deadline, or an open task whose finished work blocks took longer than its estimate.
_Avoid_: Issue, warning, todo

**Rail**:
The narrow column of icons down the web app's left edge that opens its four pages, Calendar, Tasks, Insights and Settings, with the account and the theme at its foot.
_Avoid_: Sidebar, navbar

**Settings category**:
One part of Settings, listed with a one-line state beside the open one: Overview, Calendars, Spaces, Connections, Agents and MCP clients. The overview shows a failing connection first, and each category has its own address, such as `/settings/calendars`.
_Avoid_: Settings page, tab, section

**On the calendar**:
Whether a synced calendar's events are drawn on the calendar. This browser remembers the choice, and a calendar off the calendar stays synced and still counts toward free time.
_Avoid_: Shown, visible, on screen

**Backup**:
A full copy of the database, named `ras-<Prague time>.db`, in the R2 bucket. Cloud Scheduler asks for one every night through the backup route, and the owner takes one with `ras backup`.
_Avoid_: Snapshot, dump, export

**Instance**:
One running ras process on Cloud Run. Each one picks its own id, which `/health` answers, so a caller sees when another instance answers, as after an idle stop or a deploy.
_Avoid_: Container, server

**Smoke run**:
The checks `bun run --cwd apps/e2e smoke` runs against the service's `run.app` address: a write survives an idle stop, a deploy loses no write, the replica restores, and a connector keeps calling tools without a new authorization.
_Avoid_: Smoke test
