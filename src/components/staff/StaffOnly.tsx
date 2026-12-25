import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation } from 'react-router'

import { useSession } from '../../lib/session'
import { isStaff } from '../../lib/staff'
import { textLinkClass } from '../ui/buttonStyles'

const pageClass = 'mx-auto flex max-w-3xl flex-col gap-gutter-md px-gutter-md py-section sm:px-page-margin'

/** Shows its content to staff and admins only. Guests log in first; residents are told it is for staff. */
export function StaffOnly({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { user, ready } = useSession()
  const { pathname, search } = useLocation()

  if (!ready) {
    return <p role="status" className={`${pageClass} text-body-md text-muted`}>{t('home.finder.loading')}</p>
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: `${pathname}${search}` }} />
  }
  if (!isStaff(user)) {
    return (
      <div className={pageClass}>
        <h1 className="text-headline-lg text-ink">{t('staff.onlyTitle')}</h1>
        <p className="text-body-lg text-muted">{t('staff.onlyMessage')}</p>
        <Link to="/issues" className={`self-start ${textLinkClass}`}>{t('report.staffLink')}</Link>
      </div>
    )
  }
  return children
}
