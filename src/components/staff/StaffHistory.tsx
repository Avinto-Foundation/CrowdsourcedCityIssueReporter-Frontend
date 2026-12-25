import { useTranslation } from 'react-i18next'

import { formatDate } from '../../lib/dates'
import { usePreferences } from '../../lib/preferences'
import type { IssueHistory, StaffIssue, UserSummary } from '../../lib/staff'

interface Entry {
  key: string
  at: string
  label: string
  by: UserSummary | null
  remarks?: string
}

/** Every recorded change to a report, oldest first, with who made it and their remarks. */
export function StaffHistory({ issue, history }: { issue: StaffIssue; history: IssueHistory }) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const status = (value: string) => t(`status.${value}`)
  const priority = (value: string) => t(`staff.priorities.${value}`)

  const entries: Entry[] = [
    { key: 'created', at: issue.created_at, label: t('staff.history.submitted'), by: null },
    ...history.statuses.map((entry) => ({
      key: `status-${entry.id}`,
      at: entry.created_at,
      label: entry.entry_type === 'Reopen Rejected'
        ? t('staff.history.reopenRejected')
        : t('staff.history.status', { from: status(entry.previous_status), to: status(entry.new_status) }),
      by: entry.changed_by,
      remarks: entry.remarks,
    })),
    ...history.assignments.map((entry) => ({
      key: `assignment-${entry.id}`,
      at: entry.created_at,
      label: entry.previous_assignee
        ? t('staff.history.reassigned', { from: entry.previous_assignee.full_name, to: entry.new_assignee?.full_name ?? '' })
        : t('staff.history.assigned', { to: entry.new_assignee?.full_name ?? '' }),
      by: entry.assigned_by,
    })),
    ...history.priorities.map((entry) => ({
      key: `priority-${entry.id}`,
      at: entry.created_at,
      label: t('staff.history.priority', { from: priority(entry.previous_priority), to: priority(entry.new_priority) }),
      by: entry.changed_by,
      remarks: entry.remarks,
    })),
  ].sort((a, b) => a.at.localeCompare(b.at))

  return (
    <ol className="flex flex-col">
      {entries.map((entry) => (
        <li key={entry.key} className="relative border-l-2 border-line pb-gutter-md pl-gutter-md last:pb-0">
          <span aria-hidden="true" className="absolute top-1.5 -left-[7px] h-3 w-3 rounded-full border-2 border-surface bg-teal" />
          <p className="text-label-lg text-ink">{entry.label}</p>
          <p className="text-label-sm text-muted">
            <time dateTime={entry.at} className="tabular-nums">{formatDate(entry.at, { calendar, language, withTime: true })}</time>
            {entry.by && <> · {t('staff.history.by', { name: entry.by.full_name, role: t(`staff.roles.${entry.by.role}`) })}</>}
          </p>
          {entry.remarks && <p className="mt-1 text-body-sm text-pretty text-body">“{entry.remarks}”</p>}
        </li>
      ))}
    </ol>
  )
}
