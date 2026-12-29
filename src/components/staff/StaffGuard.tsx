import { useTranslation } from 'react-i18next'
import { Link, Navigate, Outlet, useLocation } from 'react-router'

import { textLinkClass } from '../ui/buttonStyles'
import { useSession } from '../../lib/session'
import { isStaff } from '../../lib/staff'

/**
 * Lets staff into the workspace pages. Guests are sent to log in; residents
 * are told the workspace is for staff. The frame around it comes from Layout,
 * so moving between workspace and public pages keeps the same sidebar.
 */
export function StaffGuard() {
  const { t } = useTranslation()
  const { user, ready } = useSession()
  const { pathname, search } = useLocation()

  if (!ready) return <p role="status" className="mx-(--page-mx) max-w-3xl px-gutter-md py-(--page-pad-y) text-body-md text-muted sm:px-page-margin">{t('home.finder.loading')}</p>
  if (!user) return <Navigate to="/login" replace state={{ from: `${pathname}${search}` }} />
  if (!isStaff(user)) {
    return (
      <div className="mx-(--page-mx) flex max-w-3xl flex-col gap-gutter-md px-gutter-md py-(--page-pad-y) sm:px-page-margin">
        <h1 className="text-headline-lg text-ink">{t('staff.onlyTitle')}</h1>
        <p className="text-body-lg text-muted">{t('staff.onlyMessage')}</p>
        <Link to="/issues" className={`self-start ${textLinkClass}`}>{t('report.staffLink')}</Link>
      </div>
    )
  }
  return <Outlet />
}
