import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { LogoMark } from './Logo'
import { CalendarToggle, LanguageToggle } from './PreferenceToggles'
import { NAV_LINKS } from './navLinks'

/** Site footer with a short description, quick links and preferences. */
export function SiteFooter() {
  const { t } = useTranslation()

  return (
    <footer className="border-t border-neutral-border bg-white py-12">
      <div className="mx-auto max-w-7xl px-gutter-md sm:px-page-margin">
        <div className="grid grid-cols-1 gap-gutter-xl border-b border-neutral-border pb-gutter-xl md:grid-cols-12">
          <div className="flex flex-col gap-gutter-md md:col-span-5">
            <div className="flex items-center gap-gutter-sm">
              <LogoMark size={28} />
              <span className="text-title-lg text-main-text">{t('app.name')}</span>
            </div>
            <p className="max-w-prose text-body-md text-pretty text-warm-taupe">{t('footer.about')}</p>
            <span className="text-label-sm text-main-text">{t('footer.scope')}</span>
          </div>

          <div className="flex flex-col gap-gutter-sm md:col-span-3">
            <h2 className="text-title-md text-main-text">{t('footer.quickLinks')}</h2>
            <nav aria-label={t('nav.footer')} className="flex flex-col gap-gutter-xs">
              {NAV_LINKS.map((link) => (
                <Link key={link.key} to={link.to} className="py-0.5 text-body-md text-warm-taupe hover:text-main-text">
                  {t(link.key)}
                </Link>
              ))}
            </nav>
          </div>

          <div className="flex flex-col gap-gutter-sm md:col-span-4">
            <h2 className="text-title-md text-main-text">{t('footer.preferences')}</h2>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <LanguageToggle />
              <CalendarToggle />
            </div>
            <p className="text-body-md text-warm-taupe">{t('footer.timeNote')}</p>
          </div>
        </div>

        <div className="pt-gutter-lg">
          <span className="text-label-sm text-warm-taupe">{t('footer.platform')}</span>
        </div>
      </div>
    </footer>
  )
}
