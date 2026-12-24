import { useTranslation } from 'react-i18next'

import { formatNumber } from '../../lib/dates'
import { usePreferences } from '../../lib/preferences'
import { ISSUE_STATUSES } from '../../lib/types'
import { STATUS_PILL } from '../issues/statusStyles'
import { Section } from '../ui/Section'

/**
 * The steps every report goes through, as one connected, numbered track. Each
 * number is tinted in its status colour, the same as the status labels.
 * Across the page on wide screens, down the page on narrow ones.
 */
export function LifecycleSection() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const last = ISSUE_STATUSES.length - 1

  return (
    <Section id="how-it-works" heading={t('home.lifecycle.heading')} description={t('home.lifecycle.description')}>
      <ol className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-6 lg:gap-gutter-md">
        {ISSUE_STATUSES.map((status, index) => {
          return (
            <li key={status} className="relative flex gap-gutter-md lg:flex-col">
              {/* The line joining this step to the next one. */}
              {index < last && (
                <span
                  aria-hidden="true"
                  className="absolute top-12 -bottom-gutter-lg left-[22px] w-0.5 bg-line-strong lg:top-[22px] lg:right-[-16px] lg:bottom-auto lg:left-12 lg:h-0.5 lg:w-auto"
                />
              )}
              <span
                aria-hidden="true"
                className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-title-md ring-4 ring-paper ${STATUS_PILL[status]}`}
              >
                {formatNumber(index + 1, language)}
              </span>
              <div className="flex flex-col gap-1 pb-gutter-xs lg:pr-gutter-sm">
                <h3 className="text-title-md text-ink">{t(`status.${status}`)}</h3>
                <p className="text-label-sm text-pretty text-muted">{t(`home.lifecycle.steps.${status}`)}</p>
              </div>
            </li>
          )
        })}
      </ol>
    </Section>
  )
}
