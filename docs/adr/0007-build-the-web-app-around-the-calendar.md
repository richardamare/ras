---
title: Build the web app around the calendar
status: accepted
date: 2026-11-29
---

# 7. Build the web app around the calendar

## Context

The owner plans, works and reviews their time in the calendar, but the web app gives the calendar one page among seven: Home, Board, Tasks, Calendar, Insights, Projects and Settings. Planning a task means finding it on one page and its free time on another, and Board, Tasks, Projects and Home each list the same tasks a different way. A prototype on `/prototype` tried four layouts for each page, and the owner chose one of each.

## Decision

The calendar opens at `/`. A narrow rail replaces the sidebar and holds four pages, Calendar, Tasks, Insights and Settings. The running work block shows in every page's header with its stop.

Calendar keeps the week grid on screen and a panel beside it. The panel has three tabs. Plan lists the owner's tasks that still need time, and a task dragged onto the grid plans a work block. Inbox lists invitations to answer and tasks captured but not sorted. Review lists the tasks agents wait on. Selecting a task or an event opens its detail in the same panel. Deadlines show in the grid's all-day row.

Tasks is one list, grouped by project, status or deadline. Each row shows the task's time spent and planned against its estimate. It also shows the task's next work block, or the time the task still needs. Board, Projects and Home are removed, and Tasks takes their jobs.

Insights reads one period and one set of calendars two ways. The report has the totals, a chart by calendar and the loose ends. The timesheet has the time by project, task and meeting against the period's days, weeks or months.

Settings is one page of two panes. The categories each have a one-line state, and the open category sits beside them. The page opens on an overview of what needs attention. Calendars and Spaces show this week beside them, drawn as the current settings would draw it.

## Consequences

- Home's agenda, Board's columns and the project pages go, and their routes redirect to Calendar or Tasks.
- A project no longer has its own page, so changing its name, space, status and description moves into Tasks.
- The rail fits a desktop window first, and a phone layout is its own decision later.
- Every page shares one shell, so a change to the header or the detail panel reaches all four.
- Mail and memory stay out of the web app, as they are today.
