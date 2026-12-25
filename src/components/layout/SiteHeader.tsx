import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router'

import { AccountLinks } from './AccountLinks'
import { LogoMark, Wordmark } from './Logo'
import { NAV_LINKS } from './navLinks'
import { NotificationBell } from './NotificationBell'
import { CalendarToggle, LanguageToggle } from './PreferenceToggles'
import { useUnreadCount } from './useUnreadCount'
import { buttonClass } from '../ui/buttonStyles'
import { formatNumber } from '../../lib/dates'
import { usePreferences } from '../../lib/preferences'
import { useSession } from '../../lib/session'
import { isStaff } from '../../lib/staff'

function desktopLinkClass({ isActive }: { isActive: boolean }) {
  return isActive
    ? 'border-b-2 border-teal pb-0.5 text-label-lg whitespace-nowrap text-teal'
    : 'border-b-2 border-transparent pb-0.5 text-label-lg whitespace-nowrap text-muted transition-colors duration-150 hover:text-ink'
}

function mobileLinkClass({ isActive }: { isActive: boolean }) {
  return `py-2 text-label-lg ${isActive ? 'text-teal underline decoration-teal-soft decoration-2 underline-offset-4' : 'text-ink'}`
}

/** Sticky site header with navigation, preferences, account links and the report button. */
export function SiteHeader() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const { user } = useSession()
  const unread = useUnreadCount()
  // Staff cannot report issues, so their main button opens their workspace instead.
  const action = isStaff(user)
    ? { to: '/staff', label: t('staff.nav'), short: t('staff.navShort') }
    : { to: '/report', label: t('nav.report'), short: t('nav.reportShort') }
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-gutter-md px-gutter-md py-3.5 sm:px-page-margin">
        <Link to="/" className="flex shrink-0 items-center gap-gutter-sm rounded-sm" onClick={closeMenu}>
          <LogoMark />
          <Wordmark />
        </Link>

        <nav aria-label={t('nav.primary')} className="hidden items-center gap-gutter-md lg:flex xl:gap-gutter-lg">
          {NAV_LINKS.map((link) => (
            <NavLink key={link.key} to={link.to} end={link.end} className={link.to.includes('#') ? desktopLinkClass({ isActive: false }) : desktopLinkClass}>
              {t(link.key)}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-gutter-sm whitespace-nowrap lg:flex xl:gap-gutter-md">
          <LanguageToggle />
          <span aria-hidden="true" className="h-5 w-px bg-line" />
          <CalendarToggle />
          <span aria-hidden="true" className="mx-gutter-xs h-6 w-px bg-line-strong" />
          {user && <NotificationBell count={unread} />}
          <AccountLinks compact />
          <Link to={action.to} aria-label={action.label} className={buttonClass('primary', 'sm')}>
            <span aria-hidden="true" className="xl:hidden">{action.short}</span>
            <span aria-hidden="true" className="hidden xl:inline">{action.label}</span>
          </Link>
        </div>

        <div className="flex items-center gap-gutter-sm lg:hidden">
          <Link to={action.to} onClick={closeMenu} className={buttonClass('primary', 'sm')}>
            {action.short}
          </Link>
          <button
            type="button"
            aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-sm border border-line-strong bg-surface text-ink transition-colors duration-150 hover:border-ink"
          >
            {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
            {/* Unread notifications are listed inside the menu. */}
            {unread > 0 && !menuOpen && <span aria-hidden="true" className="absolute -top-1 -right-1 h-3 w-3 rounded-full border-2 border-surface bg-brick" />}
          </button>
        </div>
      </div>

      <div id="mobile-menu" hidden={!menuOpen} className="border-t border-line bg-surface px-gutter-md py-gutter-md lg:hidden">
        <nav aria-label={t('nav.mobile')} className="flex flex-col gap-gutter-sm">
          {NAV_LINKS.map((link) => (
            <NavLink key={link.key} to={link.to} end={link.end} onClick={closeMenu} className={link.to.includes('#') ? mobileLinkClass({ isActive: false }) : mobileLinkClass}>
              {t(link.key)}
            </NavLink>
          ))}
          {user && (
            <NavLink to="/notifications" onClick={closeMenu} className={mobileLinkClass}>
              {t('notifications.title')}
              {unread > 0 && (
                <span className="ml-gutter-sm rounded-full bg-brick px-2 py-0.5 text-label-sm text-white tabular-nums">
                  {t('notifications.unreadCount', { count: formatNumber(unread, language) })}
                </span>
              )}
            </NavLink>
          )}
          <div className="flex flex-wrap items-center justify-between gap-gutter-md border-t border-line pt-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <LanguageToggle />
              <CalendarToggle />
            </div>
            <AccountLinks onNavigate={closeMenu} />
          </div>
        </nav>
      </div>
    </header>
  )
}
