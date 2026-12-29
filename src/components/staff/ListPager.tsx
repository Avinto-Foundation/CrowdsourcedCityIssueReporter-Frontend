import { useTranslation } from 'react-i18next'
import { Link, useLocation, useSearchParams } from 'react-router'

import { buttonClass } from '../ui/buttonStyles'
import { formatNumber } from '../../lib/dates'
import { ISSUES_PAGE_SIZE } from '../../lib/issues'
import { usePageNumber } from '../../lib/usePageNumber'
import { usePreferences } from '../../lib/preferences'

/** Previous and next links for a list the backend sends ten at a time. */
export function ListPager({ count }: { count: number }) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const page = usePageNumber()
  const totalPages = Math.max(1, Math.ceil(count / ISSUES_PAGE_SIZE))

  if (totalPages <= 1) return null

  function link(number: number): string {
    const next = new URLSearchParams(params)
    if (number > 1) next.set('page', String(number))
    else next.delete('page')
    const search = next.toString()
    return search ? `${pathname}?${search}` : pathname
  }

  return (
    <nav aria-label={t('issues.pagination.label')} className="flex flex-wrap items-center justify-between gap-gutter-md border-t border-line pt-gutter-lg">
      {page > 1 ? <Link to={link(page - 1)} className={buttonClass('secondary')}>{t('issues.pagination.previous')}</Link> : <span />}
      <p className="text-label-lg text-muted tabular-nums">
        {t('issues.pagination.page', { page: formatNumber(page, language), total: formatNumber(totalPages, language) })}
      </p>
      {page < totalPages ? <Link to={link(page + 1)} className={buttonClass('secondary')}>{t('issues.pagination.next')}</Link> : <span />}
    </nav>
  )
}
