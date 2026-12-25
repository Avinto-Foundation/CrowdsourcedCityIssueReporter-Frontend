import { useTranslation } from 'react-i18next'

import type { IssuePriority } from '../../lib/types'

const PRIORITY_STYLE: Record<IssuePriority, string> = {
  Low: 'bg-subtle text-muted',
  Medium: 'bg-subtle text-ink',
  High: 'bg-marigold-tint text-ink',
  Urgent: 'bg-wine-tint text-wine',
}

/** A report's priority, with the word always shown so it never relies on colour. */
export function PriorityBadge({ priority }: { priority: IssuePriority }) {
  const { t } = useTranslation()
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-label-sm font-semibold ${PRIORITY_STYLE[priority]}`}>
      {t('staff.priorityLabel', { priority: t(`staff.priorities.${priority}`) })}
    </span>
  )
}
