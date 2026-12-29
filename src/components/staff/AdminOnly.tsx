import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { useSession } from '../../lib/session'
import { isAdmin } from '../../lib/staff'
import { textLinkClass } from '../ui/buttonStyles'

/**
 * Shows its content to District Admins and the Superadmin, or to the
 * Superadmin alone with `superadminOnly`. Other staff are told who it is for.
 * Used inside the staff workspace, which has already checked for staff.
 */
export function AdminOnly({ children, superadminOnly = false, message }: {
  children: ReactNode
  superadminOnly?: boolean
  /** Who looks after this page, shown to staff who cannot use it. */
  message?: string
}) {
  const { t } = useTranslation()
  const { user } = useSession()
  const allowed = superadminOnly ? user?.role === 'Superadmin' : isAdmin(user)

  if (allowed) return children

  return (
    <div className="mx-(--page-mx) flex max-w-3xl flex-col gap-gutter-md px-gutter-md py-(--page-pad-y) sm:px-page-margin">
      <h1 className="text-headline-lg text-ink">{t('accounts.onlyTitle')}</h1>
      <p className="text-body-lg text-muted">{message ?? (superadminOnly ? t('accounts.onlySuperadmin') : t('accounts.onlyAdmins'))}</p>
      <Link to="/staff" className={`self-start ${textLinkClass}`}>{t('staff.back')}</Link>
    </div>
  )
}
