import { Bell } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'

import { formatNumber, type Language } from '../../lib/dates'
import { usePreferences } from '../../lib/preferences'

/** "99+" above 99, in the language's digits. */
function unreadBadgeText(count: number, language: Language): string {
  return count > 99 ? `${formatNumber(99, language)}+` : formatNumber(count, language)
}

/** Bell icon linking to the notifications page, with a badge for unread notifications. */
export function NotificationBell({ count }: { count: number }) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const label = count > 0 ? t('notifications.bellUnread', { count: formatNumber(count, language) }) : t('notifications.title')

  return (
    <NavLink
      to="/notifications"
      aria-label={label}
      title={label}
      className={({ isActive }) =>
        `relative inline-flex h-10 w-10 items-center justify-center rounded-sm transition-colors duration-150 hover:bg-subtle ${isActive ? 'text-teal' : 'text-ink'}`
      }
    >
      <Bell size={20} aria-hidden="true" />
      {count > 0 && (
        <span aria-hidden="true" className="absolute top-0.5 right-0.5 min-w-5 rounded-full bg-brick px-1 text-center text-[11px] leading-5 font-semibold text-white tabular-nums">
          {unreadBadgeText(count, language)}
        </span>
      )}
    </NavLink>
  )
}
