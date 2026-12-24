import { useTranslation } from 'react-i18next'

import type { IssueStatus } from '../../lib/types'
import { STATUS_DOT, STATUS_PILL } from './statusStyles'

/** Coloured pill for an issue's status, in the user's language. */
export function StatusBadge({ status }: { status: IssueStatus }) {
  const { t } = useTranslation()

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-label-sm font-semibold ${STATUS_PILL[status]}`}>
      <span className={`h-2 w-2 rounded-full ${STATUS_DOT[status]}`} aria-hidden="true" />
      {t(`status.${status}`)}
    </span>
  )
}
