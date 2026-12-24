import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, NavLink } from 'react-router'

import { LogoMark } from './Logo'
import { NAV_LINKS } from './navLinks'
import { CalendarToggle, LanguageToggle } from './PreferenceToggles'

function desktopLinkClass({ isActive }: { isActive: boolean }) {
  return isActive
    ? 'border-b-2 border-terracotta-deep pb-0.5 text-label-lg text-terracotta-deep'
    : 'border-b-2 border-transparent pb-0.5 text-label-lg text-warm-taupe transition-colors duration-150 hover:text-main-text'
}

function mobileLinkClass({ isActive }: { isActive: boolean }) {
  return `py-2 text-label-lg ${isActive ? 'text-terracotta-deep' : 'text-main-text'}`
}

/** Sticky site header with navigation, preferences and the report button. */
export function SiteHeader() {
  const { t } = useTranslation()
  const [menuOpen, setMenuOpen] = useState(false)
  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-border bg-white">
      <div className="mx-auto flex h-18 max-w-7xl items-center justify-between gap-gutter-md px-gutter-md py-3.5 sm:px-page-margin">
        <Link to="/" className="flex items-center gap-gutter-sm rounded-sm" onClick={closeMenu}>
          <LogoMark />
          <span className="text-title-lg tracking-tight text-main-text">{t('app.name')}</span>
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
          <CalendarToggle />
          <Link to="/login" className="px-2 py-2 text-label-lg text-main-text transition-colors duration-150 hover:text-terracotta-deep">
            {t('nav.login')}
          </Link>
          <Link to="/report" className="inline-flex items-center justify-center gap-gutter-sm rounded-base bg-terracotta-deep px-gutter-lg py-2.5 text-label-lg text-white transition-colors duration-150 hover:bg-main-text">
            {t('nav.report')}
          </Link>
        </div>

        <div className="flex items-center gap-gutter-sm lg:hidden">
          <Link to="/report" onClick={closeMenu} className="inline-flex items-center justify-center rounded-base bg-terracotta-deep px-3 py-2 text-label-sm text-white transition-colors duration-150 hover:bg-main-text">
            {t('nav.reportShort')}
          </Link>
          <button
            type="button"
            aria-label={menuOpen ? t('nav.closeMenu') : t('nav.openMenu')}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            onClick={() => setMenuOpen((open) => !open)}
            className="inline-flex h-10 w-10 items-center justify-center rounded-base border border-neutral-border bg-white text-main-text transition-colors duration-150 hover:bg-neutral-subtle"
          >
            {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div id="mobile-menu" hidden={!menuOpen} className="border-t border-neutral-border bg-white px-gutter-md py-gutter-md lg:hidden">
        <nav aria-label={t('nav.mobile')} className="flex flex-col gap-gutter-sm">
          {NAV_LINKS.map((link) => (
            <NavLink key={link.key} to={link.to} end={link.end} onClick={closeMenu} className={link.to.includes('#') ? mobileLinkClass({ isActive: false }) : mobileLinkClass}>
              {t(link.key)}
            </NavLink>
          ))}
          <div className="flex flex-wrap items-center justify-between gap-gutter-md border-t border-neutral-border pt-gutter-sm">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <LanguageToggle />
              <CalendarToggle />
            </div>
            <Link to="/login" onClick={closeMenu} className="py-2 text-label-lg text-main-text">
              {t('nav.login')}
            </Link>
          </div>
        </nav>
      </div>
    </header>
  )
}
