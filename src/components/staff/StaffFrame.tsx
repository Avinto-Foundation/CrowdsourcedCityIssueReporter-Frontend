import { Bell, ClipboardList, Flag, LayoutDashboard, LogOut, Map, Menu, RotateCcw, Rows3, UserRound, Users, X, type LucideIcon } from 'lucide-react'
import { Suspense, useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink, useLocation } from 'react-router'

import { LogoMark, Wordmark } from '../layout/Logo'
import { NotificationBell } from '../layout/NotificationBell'
import { CalendarToggle, LanguageToggle } from '../layout/PreferenceToggles'
import { useUnreadCount } from '../layout/useUnreadCount'
import { formatNumber } from '../../lib/dates'
import { countPending, MODERATION_CHANGED } from '../../lib/moderation'
import { usePreferences } from '../../lib/preferences'
import { useSession } from '../../lib/session'
import { isAdmin } from '../../lib/staff'
import { useAsync } from '../../lib/useAsync'

interface SidebarLink {
  to: string
  key: string
  icon: LucideIcon
  /** Other addresses that belong to this page, such as a report opened from the list. */
  also?: string[]
  adminOnly?: boolean
  /** Which waiting count to show beside it. */
  count?: 'flags' | 'reopen'
}

/** The workspace pages, in sidebar order. */
const WORKSPACE_LINKS: SidebarLink[] = [
  { to: '/staff', key: 'staff.sidebar.dashboard', icon: LayoutDashboard },
  { to: '/staff/reports', key: 'staff.sidebar.reports', icon: ClipboardList, also: ['/staff/issues/'] },
  { to: '/staff/flags', key: 'staff.sidebar.flags', icon: Flag, adminOnly: true, count: 'flags' },
  { to: '/staff/reopen-requests', key: 'staff.sidebar.reopen', icon: RotateCcw, adminOnly: true, count: 'reopen' },
  { to: '/staff/accounts', key: 'staff.sidebar.accounts', icon: Users, adminOnly: true },
]

/** The pages residents see, which staff open in the same frame. */
const PUBLIC_LINKS: SidebarLink[] = [
  { to: '/issues', key: 'nav.browse', icon: Rows3 },
  { to: '/map', key: 'nav.map', icon: Map },
]

/** Shown while a page or the session loads. */
export function PageLoading() {
  const { t } = useTranslation()
  return <p role="status" className="mx-(--page-mx) max-w-3xl px-gutter-md py-(--page-pad-y) text-body-md text-muted sm:px-page-margin">{t('home.finder.loading')}</p>
}

/**
 * The frame staff see on every page, in the workspace and on public pages
 * alike: a sidebar with the pages their role can use, notifications and
 * preferences. On narrow screens the sidebar slides out from a menu button.
 */
export function StaffFrame({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  const { pathname } = useLocation()
  const unread = useUnreadCount()
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  useEffect(() => {
    if (!menuOpen) return
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [menuOpen])

  return (
    <div data-frame="staff" className="min-h-screen bg-paper text-ink antialiased lg:flex">
      <a
        href="#main-content"
        className="sr-only rounded-sm bg-surface px-gutter-md py-gutter-sm text-label-lg text-ink focus:not-sr-only focus:fixed focus:top-gutter-sm focus:left-gutter-sm focus:z-50"
      >
        {t('skipLink')}
      </a>

      {/* Always shown on wide screens. */}
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r border-line bg-surface lg:block">
        <Sidebar unread={unread} />
      </aside>

      {/* A slide-out panel on narrow screens. */}
      {menuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label={t('staff.sidebar.closeMenu')} tabIndex={-1} onClick={() => setMenuOpen(false)} className="absolute inset-0 bg-ink/40" />
          <div id="staff-menu" className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-line bg-surface shadow-lg">
            <button
              type="button"
              aria-label={t('staff.sidebar.closeMenu')}
              onClick={() => setMenuOpen(false)}
              className="absolute top-3 right-3 inline-flex h-10 w-10 items-center justify-center rounded-sm text-ink hover:bg-subtle"
            >
              <X size={20} aria-hidden="true" />
            </button>
            <Sidebar unread={unread} onNavigate={() => setMenuOpen(false)} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Narrow screens only: the sidebar holds all of this on wide ones. */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-gutter-md border-b border-line bg-surface px-gutter-md lg:hidden">
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              aria-label={t('staff.sidebar.openMenu')}
              aria-expanded={menuOpen}
              aria-controls="staff-menu"
              onClick={() => setMenuOpen(true)}
              className="relative inline-flex h-10 w-10 items-center justify-center rounded-sm border border-line-strong text-ink hover:border-ink"
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <Link to="/staff" className="flex items-center gap-gutter-sm rounded-sm">
              <LogoMark size={30} />
              <Wordmark size="sm" />
            </Link>
          </div>
          <NotificationBell count={unread} />
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
          <Suspense fallback={<PageLoading />}>
            {children}
          </Suspense>
        </main>
      </div>
    </div>
  )
}

function Sidebar({ unread, onNavigate }: { unread: number; onNavigate?: () => void }) {
  const { t } = useTranslation()
  const { user, signOut } = useSession()
  const { pathname } = useLocation()
  const [signingOut, setSigningOut] = useState(false)
  const admin = isAdmin(user)
  const pending = usePendingCounts(admin)

  function linkClass(link: { also?: string[] }) {
    return ({ isActive }: { isActive: boolean }) => {
      const active = isActive || Boolean(link.also?.some((prefix) => pathname.startsWith(prefix)))
      return `flex min-h-11 items-center gap-gutter-sm rounded-sm px-3 text-label-lg transition-colors duration-150 ${
        active ? 'bg-teal-tint text-teal' : 'text-body hover:bg-subtle hover:text-ink'
      }`
    }
  }

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await signOut()
    } catch {
      // The user is logged out locally even if the request failed.
    } finally {
      setSigningOut(false)
      onNavigate?.()
    }
  }

  const sectionHeading = 'px-3 pb-1 text-label-sm font-semibold text-muted'

  return (
    <div className="flex h-full flex-col gap-gutter-lg overflow-y-auto px-gutter-md py-gutter-md">
      <Link to="/staff" onClick={onNavigate} className="flex flex-col gap-1 rounded-sm pr-10 lg:pr-0">
        <span className="flex items-center gap-gutter-sm">
          <LogoMark />
          <Wordmark />
        </span>
        <span className="pl-[42px] text-label-sm text-muted">{t('staff.workspace')}</span>
      </Link>

      <nav aria-label={t('staff.sidebar.label')} className="flex flex-col gap-1">
        {WORKSPACE_LINKS.filter((link) => !link.adminOnly || admin).map((link) => (
          <NavLink key={link.to} to={link.to} end onClick={onNavigate} className={linkClass(link)}>
            <link.icon size={20} aria-hidden="true" className="shrink-0" />
            <span className="flex-1">{t(link.key)}</span>
            {link.count && <CountBadge count={pending?.[link.count] ?? 0} label="staff.sidebar.waiting" />}
          </NavLink>
        ))}
        <NavLink to="/notifications" onClick={onNavigate} className={linkClass({})}>
          <Bell size={20} aria-hidden="true" className="shrink-0" />
          <span className="flex-1">{t('notifications.title')}</span>
          <CountBadge count={unread} label="notifications.unreadCount" />
        </NavLink>
      </nav>

      <nav aria-label={t('staff.sidebar.publicLabel')} className="flex flex-col gap-1">
        <p className={sectionHeading}>{t('staff.sidebar.publicHeading')}</p>
        {PUBLIC_LINKS.map((link) => (
          <NavLink key={link.to} to={link.to} onClick={onNavigate} className={linkClass(link)}>
            <link.icon size={20} aria-hidden="true" className="shrink-0" />
            {t(link.key)}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-gutter-md border-t border-line pt-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm px-3">
          <LanguageToggle />
          <span aria-hidden="true" className="h-5 w-px bg-line" />
          <CalendarToggle />
        </div>
        <div className="flex items-center gap-gutter-sm rounded-sm bg-paper px-3 py-2.5">
          <UserRound size={20} aria-hidden="true" className="shrink-0 text-muted" />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-label-lg text-ink"><span className="sr-only">{t('nav.signedInAs')} </span>{user?.full_name || user?.username}</span>
            {user && <span className="text-label-sm text-muted">{t(`staff.roles.${user.role}`)}</span>}
          </span>
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label={t('nav.logout')}
            title={t('nav.logout')}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-sm text-muted transition-colors duration-150 hover:bg-surface hover:text-ink disabled:cursor-wait"
          >
            <LogOut size={20} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  )
}

/** A small count beside a sidebar item, read out with its meaning. */
function CountBadge({ count, label }: { count: number; label: string }) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  if (count <= 0) return null
  const number = formatNumber(count, language)
  return (
    <span className="rounded-full bg-brick px-2 py-0.5 text-label-sm text-white tabular-nums">
      <span className="sr-only">{t(label, { count, number })}</span>
      <span aria-hidden="true">{number}</span>
    </span>
  )
}

/**
 * How many flags and reopening requests wait for an admin. Checked again on
 * every page change and after each moderation decision.
 */
function usePendingCounts(admin: boolean): { flags: number; reopen: number } | null {
  const { pathname } = useLocation()
  const [tick, setTick] = useState(0)

  useEffect(() => {
    const refresh = () => setTick((value) => value + 1)
    window.addEventListener(MODERATION_CHANGED, refresh)
    return () => window.removeEventListener(MODERATION_CHANGED, refresh)
  }, [])

  const counts = useAsync((signal) => (admin ? countPending(signal) : Promise.resolve(null)), [admin, pathname, tick])
  return counts.status === 'success' ? counts.data : null
}
