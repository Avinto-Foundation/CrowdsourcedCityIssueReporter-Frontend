import { ImageOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { formatDate, formatNumber } from '../../lib/dates'
import { issueImageUrl, listIssueImages, REGISTER_DIGITS } from '../../lib/issues'
import { usePreferences } from '../../lib/preferences'
import type { PublicIssue } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { StatusBadge } from './StatusBadge'

/** The issue's first reporter photo, or a placeholder when it has none. */
function IssuePhoto({ issue }: { issue: PublicIssue }) {
  const { t } = useTranslation()
  const images = useAsync((signal) => listIssueImages(issue.id, signal), [issue.id])
  const photo = images.status === 'success'
    ? images.data.results.find((image) => image.image_type === 'Reporter') ?? images.data.results[0]
    : undefined

  return (
    <div className="aspect-[4/3] w-full overflow-hidden bg-subtle">
      {photo ? (
        <img
          src={issueImageUrl(photo.id)}
          alt={t('issue.photoAlt', { title: issue.title })}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-gutter-xs text-muted">
          {images.status !== 'loading' && (
            <>
              <ImageOff size={28} aria-hidden="true" />
              <span className="text-label-sm">{t('issue.noPhoto')}</span>
            </>
          )}
        </div>
      )}
    </div>
  )
}


/**
 * Summary card for an issue, linking to its details page. With `newTab` the
 * page opens in a new tab, for example so a half-filled form is not lost.
 */
export function IssueCard({ issue, newTab = false }: { issue: PublicIssue; newTab?: boolean }) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const ward = issue.ward_details
  const nepali = language === 'ne'
  const category = nepali ? issue.category_details.name_ne : issue.category_details.name_en
  const municipality = nepali ? ward.municipality_name_ne : ward.municipality_name

  return (
    <Link
      to={`/issues/${issue.id}`}
      {...(newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface transition-colors duration-150 hover:border-line-strong"
    >
      <div className="relative">
        <IssuePhoto issue={issue} />
        <div className="absolute top-gutter-sm left-gutter-sm">
          <StatusBadge status={issue.status} />
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-gutter-xs p-gutter-md">
        <div className="flex items-baseline justify-between gap-gutter-sm">
          <span className="text-label-sm text-teal">{category}</span>
          <span className="shrink-0 text-label-sm text-muted tabular-nums">
            {t('issue.number', { number: formatNumber(issue.id, language, REGISTER_DIGITS) })}
          </span>
        </div>
        <h3 className="text-title-lg text-ink decoration-teal-soft decoration-2 underline-offset-4 group-hover:underline">{issue.title}</h3>
        {newTab && <span className="sr-only">{t('report.duplicates.opensInNewTab')}</span>}
        <dl className="mt-auto flex flex-col gap-0.5 pt-gutter-sm">
          <dt className="sr-only">{t('issue.location')}</dt>
          <dd className="text-label-sm text-ink">
            {t('issue.place', { municipality, ward: formatNumber(ward.ward_number, language) })}
          </dd>
          <dt className="sr-only">{t('issue.reported')}</dt>
          <dd className="text-label-sm text-muted tabular-nums">
            <time dateTime={issue.created_at}>{formatDate(issue.created_at, { calendar, language })}</time>
          </dd>
        </dl>
      </div>
    </Link>
  )
}
