import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router'

import { AccountLinks } from './AccountLinks'
import { LogoMark, Wordmark } from './Logo'
import { NAV_LINKS } from './navLinks'
import { CalendarToggle, LanguageToggle } from './PreferenceToggles'
import { buttonClass } from '../ui/buttonStyles'

function desktopLinkClass({ isActive }: { isActive: boolean }) {
  return isActive
    ? 'border-b-2 border-teal pb-0.5 text-label-lg text-teal'
    : 'border-b-2 border-transparent pb-0.5 text-label-lg text-muted transition-colors duration-150 hover:text-ink'
}

function mobileLinkClass({ isActive }: { isActive: boolean }) {
  return `py-2 text-label-lg ${isActive ? 'text-teal underline decoration-teal-soft decoration-2 underline-offset-4' : 'text-ink'}`
}

/** Sticky site header with navigation, preferences, account links and the report button. */
export function SiteHeader() {
  const { t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-gutter-md px-gutter-md py-3.5 sm:px-page-margin">
        <Link to="/" className="flex items-center gap-gutter-sm rounded-sm" onClick={closeMenu}>
          <LogoMark />
          <Wordmark />
        </Link>

        <nav aria-label={t('nav.primary')} className="hidden items-center gap-gutter-xl lg:flex">
          {NAV_LINKS.map((link) => (
            <NavLink key={link.key} to={link.to} end={link.end} className={link.to.includes('#') ? desktopLinkClass({ isActive: false }) : desktopLinkClass}>
              {t(link.key)}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-gutter-md lg:flex">
          <LanguageToggle />
          <span aria-hidden="true" className="h-5 w-px bg-line" />
          <CalendarToggle />
          <span aria-hidden="true" className="mx-gutter-xs h-6 w-px bg-line-strong" />
          <AccountLinks />
          <Link to="/report" className={buttonClass('primary', 'sm')}>
            {t('nav.report')}
          </Link>
        </div>

        <div className="flex items-center gap-gutter-sm lg:hidden">
          <Link to="/report" onClick={closeMenu} className={buttonClass('primary', 'sm')}>
            {t('nav.reportShort')}
          </Link>
          <button
            type="button"
            aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-sm border border-line-strong bg-surface text-ink transition-colors duration-150 hover:border-ink"
          >
            {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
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
