import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { listIssues } from '../../lib/issues'
import { usePreferences } from '../../lib/preferences'
import { useAsync } from '../../lib/useAsync'
import { IssueCard } from '../issues/IssueCard'

const RECENT_COUNT = 4

/** The four most recently reported public issues. */
export function RecentReportsSection() {
  const { t, i18n } = useTranslation()
  const { language } = usePreferences()
  const issues = useAsync((signal) => listIssues({}, signal))
  const otherLanguage = language === 'en' ? 'ne' : 'en'

  return (
    <section id="recent-reports" aria-labelledby="recent-heading" aria-busy={issues.status === 'loading'} className="py-12 sm:py-section">
      <div className="mx-auto max-w-7xl px-gutter-md sm:px-page-margin">
        <div className="mb-gutter-xl flex flex-col justify-between gap-gutter-md sm:flex-row sm:items-end">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex flex-wrap items-baseline gap-gutter-sm">
              <h2 id="recent-heading" className="text-headline-lg text-balance text-main-text">{t('home.recent.heading')}</h2>
              <span lang={otherLanguage} className="text-body-md text-warm-taupe">{i18n.getFixedT(otherLanguage)('home.recent.heading')}</span>
            </div>
            <p className="max-w-prose text-body-md text-pretty text-warm-taupe">{t('home.recent.description')}</p>
          </div>
          <Link to="/issues" className="inline-flex shrink-0 items-center gap-1.5 text-label-lg text-terracotta-deep transition-colors duration-150 hover:text-main-text">
            {t('home.recent.viewAll')}
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>

        {issues.status === 'loading' && (
          <div className="grid grid-cols-1 gap-gutter-lg sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: RECENT_COUNT }, (_, index) => (
              <div key={index} className="h-80 animate-pulse rounded-md border border-neutral-border bg-white motion-reduce:animate-none" />
            ))}
          </div>
        )}

        {issues.status === 'error' && <p className="text-body-md text-terracotta-deep">{t('home.recent.error')}</p>}

        {issues.status === 'success' && issues.data.results.length === 0 && (
          <div className="rounded-md border border-neutral-border bg-white p-gutter-lg text-body-md text-warm-taupe">
            {t('home.recent.empty')}{' '}
            <Link to="/report" className="text-terracotta-deep underline hover:text-main-text">{t('home.recent.emptyAction')}</Link>
          </div>
        )}

        {issues.status === 'success' && issues.data.results.length > 0 && (
          <ul className="grid grid-cols-1 items-stretch gap-gutter-lg sm:grid-cols-2 lg:grid-cols-4">
            {issues.data.results.slice(0, RECENT_COUNT).map((issue) => (
              <li key={issue.id}>
                <IssueCard issue={issue} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
