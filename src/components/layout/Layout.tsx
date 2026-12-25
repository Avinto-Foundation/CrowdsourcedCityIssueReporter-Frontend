import { Suspense, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Outlet, useLocation } from 'react-router'

import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'

/**
 * Page frame shared by every route: skip link, header, page content and footer.
 * Scrolls to the linked section for URLs with a hash (such as /#how-it-works)
 * and to the top for other page changes.
 */
export function Layout() {
  const { t } = useTranslation()
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      document.getElementById(hash.slice(1))?.scrollIntoView()
    } else {
      window.scrollTo(0, 0)
    }
  }, [pathname, hash])

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink antialiased">
      <a
        href="#main-content"
        className="sr-only rounded-sm bg-surface px-gutter-md py-gutter-sm text-label-lg text-ink focus:not-sr-only focus:fixed focus:top-gutter-sm focus:left-gutter-sm focus:z-50"
      >
        {t('skipLink')}
      </a>
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        {/* Pages loaded on demand, such as the report form, show this while they load. */}
        <Suspense fallback={<p role="status" className="mx-auto max-w-3xl px-gutter-md py-section text-body-md text-muted sm:px-page-margin">{t('home.finder.loading')}</p>}>
          <Outlet />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}
