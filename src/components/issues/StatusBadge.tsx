import { useTranslation } from 'react-i18next'

import type { IssueStatus } from '../../lib/types'

const STATUS_STYLES: Record<IssueStatus, string> = {
  Submitted: 'border-neutral-border bg-neutral-subtle text-main-text',
  'Under Review': 'border-neutral-border bg-neutral-subtle text-main-text',
  Assigned: 'border-transparent bg-terracotta-tint text-terracotta-deep',
  'In Progress': 'border-transparent bg-terracotta-tint text-terracotta-deep',
  Resolved: 'border-transparent bg-sage-tint text-sage-deep',
  Closed: 'border-neutral-border bg-white text-sage-deep',
}

/** Coloured label for an issue's status, in the user's language. */
export function StatusBadge({ status }: { status: IssueStatus }) {
  const { t } = useTranslation()

  return (
    <span className={`inline-flex items-center rounded-sm border px-2 py-0.5 text-label-sm ${STATUS_STYLES[status]}`}>
      {t(`status.${status}`)}
    </span>
  )
}
