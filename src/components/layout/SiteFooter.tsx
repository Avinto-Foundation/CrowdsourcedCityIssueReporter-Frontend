import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { LogoMark, Wordmark } from './Logo'
import { NAV_LINKS } from './navLinks'

/**
 * Site footer with a short description and quick links. The language and
 * calendar switches live in the header only.
 */
export function SiteFooter() {
  const { t } = useTranslation()

  return (
    <footer className="bg-teal-deep py-12 text-white">
      <div className="mx-auto max-w-7xl px-gutter-md sm:px-page-margin">
        <div className="grid grid-cols-1 gap-gutter-xl border-b border-white/15 pb-gutter-xl md:grid-cols-12">
          <div className="flex flex-col gap-gutter-md md:col-span-7">
            <div className="flex items-center gap-gutter-sm">
              <LogoMark size={28} tone="inverse" />
              <Wordmark size="sm" tone="inverse" />
            </div>
            <p className="max-w-prose text-body-md text-pretty text-white/80">{t('footer.about')}</p>
          </div>

          <div className="flex flex-col gap-gutter-sm md:col-span-4 md:col-start-9">
            <h2 className="font-sans text-title-md text-white">{t('footer.quickLinks')}</h2>
            <nav aria-label={t('nav.footer')} className="flex flex-col gap-gutter-xs">
              {NAV_LINKS.map((link) => (
                <Link key={link.key} to={link.to} className="py-0.5 text-body-md text-white/80 underline-offset-4 hover:text-white hover:underline">
                  {t(link.key)}
                </Link>
              ))}
            </nav>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-gutter-sm pt-gutter-lg sm:flex-row sm:items-center">
          <span className="text-label-sm text-white/75">{t('footer.platform')}</span>
          <span className="text-label-sm text-white/75">{t('footer.timeNote')}</span>
        </div>
      </div>
    </footer>
  )
}
