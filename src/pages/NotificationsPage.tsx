import { BellOff } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation } from 'react-router'

import { ErrorMessage } from '../components/forms/ErrorMessage'
import { buttonClass, textLinkClass } from '../components/ui/buttonStyles'
import { formatDate, formatNumber } from '../lib/dates'
import { REGISTER_DIGITS } from '../lib/issues'
import { listNotifications, markAllNotificationsRead, markNotificationRead } from '../lib/notifications'
import { usePreferences } from '../lib/preferences'
import { useSession } from '../lib/session'
import type { IssueNotification, Paginated } from '../lib/types'
import { useAsync } from '../lib/useAsync'

const pageClass = 'mx-(--page-mx) flex max-w-3xl flex-col gap-gutter-lg px-gutter-md py-(--page-pad-y) sm:px-page-margin'

/** The signed-in user's notifications. Guests are sent to log in and brought back. */
export function NotificationsPage() {
  const { t } = useTranslation()
  const { user, ready } = useSession()
  const { pathname } = useLocation()

  if (!ready) {
    return <p role="status" className={`${pageClass} text-body-md text-muted`}>{t('notifications.loading')}</p>
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: pathname }} />
  }

  return <NotificationList />
}

function NotificationList() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const first = useAsync((signal) => listNotifications(1, signal), [])
  // Later pages, appended by "Load more".
  const [more, setMore] = useState<IssueNotification[]>([])
  const [nextPage, setNextPage] = useState(2)
  const [loadingMore, setLoadingMore] = useState(false)
  // Read state changed here, laid over what was loaded.
  const [readIds, setReadIds] = useState<ReadonlySet<number>>(new Set())
  const [allRead, setAllRead] = useState(false)
  const [markingAll, setMarkingAll] = useState(false)
  const [actionFailed, setActionFailed] = useState(false)

  const header = (
    <div className="flex flex-col gap-gutter-sm">
      <h1 className="text-headline-lg text-balance text-teal">{t('notifications.title')}</h1>
      <p className="text-body-md text-pretty text-muted">{t('notifications.description')}</p>
      {language === 'ne' && <p className="text-label-sm text-muted">{t('notifications.englishOnly')}</p>}
    </div>
  )

  if (first.status === 'loading') {
    return (
      <div className={pageClass}>
        {header}
        <p role="status" className="text-body-md text-muted">{t('notifications.loading')}</p>
      </div>
    )
  }

  if (first.status === 'error') {
    return (
      <div className={pageClass}>
        {header}
        <ErrorMessage size="md">{t('notifications.failed')}</ErrorMessage>
      </div>
    )
  }

  const firstPage: Paginated<IssueNotification> = first.data
  const seen = new Set(firstPage.results.map((item) => item.id))
  // New notifications can shift later pages, so skip any already shown.
  const items = [...firstPage.results, ...more.filter((item) => !seen.has(item.id))]
  const isRead = (item: IssueNotification) => allRead || item.is_read || readIds.has(item.id)
  const anyUnread = items.some((item) => !isRead(item))
  const hasMore = firstPage.results.length + more.length < firstPage.count

  async function loadMore() {
    setLoadingMore(true)
    setActionFailed(false)
    try {
      const next = await listNotifications(nextPage)
      setMore((current) => [...current, ...next.results])
      setNextPage((page) => page + 1)
    } catch {
      setActionFailed(true)
    } finally {
      setLoadingMore(false)
    }
  }

  async function markAll() {
    setMarkingAll(true)
    setActionFailed(false)
    try {
      await markAllNotificationsRead()
      setAllRead(true)
    } catch {
      setActionFailed(true)
    } finally {
      setMarkingAll(false)
    }
  }

  function open(item: IssueNotification) {
    if (isRead(item)) return
    setReadIds((current) => new Set(current).add(item.id))
    // The page changes straight away; the request finishes in the background.
    markNotificationRead(item.id).catch(() => {})
  }

  if (items.length === 0) {
    return (
      <div className={pageClass}>
        {header}
        <div className="flex flex-col items-start gap-gutter-sm rounded-lg border border-line bg-surface p-gutter-lg">
          <BellOff size={24} aria-hidden="true" className="text-muted" />
          <h2 className="text-title-md text-ink">{t('notifications.emptyTitle')}</h2>
          <p className="text-body-md text-muted">{t('notifications.emptyMessage')}</p>
          <Link to="/issues" className={textLinkClass}>{t('notifications.browse')}</Link>
        </div>
      </div>
    )
  }

  return (
    <div className={pageClass}>
      <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
        {header}
        {anyUnread && (
          <button type="button" onClick={markAll} disabled={markingAll} className={`shrink-0 self-start sm:self-auto ${buttonClass('secondary', 'sm')}`}>
            {markingAll ? t('notifications.markingAll') : t('notifications.markAll')}
          </button>
        )}
      </div>

      {actionFailed && <ErrorMessage role="alert" size="md">{t('actions.failed')}</ErrorMessage>}

      <ul className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface">
        {items.map((item) => (
          <NotificationItem key={item.id} item={item} read={isRead(item)} onOpen={() => open(item)} />
        ))}
      </ul>

      {hasMore && (
        <button type="button" onClick={loadMore} disabled={loadingMore} className={`self-center ${buttonClass('secondary', 'md')}`}>
          {loadingMore ? t('notifications.loadingMore') : t('notifications.loadMore')}
        </button>
      )}
    </div>
  )
}

function NotificationItem({ item, read, onOpen }: { item: IssueNotification; read: boolean; onOpen: () => void }) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()

  return (
    <li className="border-b border-line last:border-b-0">
      <Link
        to={`/issues/${item.issue}`}
        onClick={onOpen}
        className={`flex gap-gutter-md px-gutter-md py-gutter-md transition-colors duration-150 hover:bg-subtle sm:px-gutter-lg ${read ? '' : 'bg-teal-tint'}`}
      >
        <span aria-hidden="true" className={`mt-2 h-2.5 w-2.5 shrink-0 rounded-full ${read ? 'bg-transparent' : 'bg-teal'}`} />
        <span className="flex min-w-0 flex-col gap-1">
          {!read && <span className="sr-only">{t('notifications.unread')}: </span>}
          {/* The backend writes messages in English. */}
          <span lang="en" className={`text-body-md text-pretty break-words text-ink ${read ? '' : 'font-semibold'}`}>{item.message}</span>
          <span className="flex flex-wrap gap-x-gutter-md gap-y-0.5 text-label-sm text-muted">
            <time dateTime={item.created_at} className="tabular-nums">{formatDate(item.created_at, { calendar, language, withTime: true })}</time>
            <span>{t('notifications.report', { number: t('issue.number', { number: formatNumber(item.issue, language, REGISTER_DIGITS) }) })}</span>
          </span>
        </span>
      </Link>
    </li>
  )
}
