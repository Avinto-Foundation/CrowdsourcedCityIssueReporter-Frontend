import { ImageOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { formatDate, formatNumber } from '../../lib/dates'
import { issueImageUrl, listIssueImages } from '../../lib/issues'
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
    <div className="aspect-[4/3] w-full overflow-hidden bg-neutral-subtle">
      {photo ? (
        <img
          src={issueImageUrl(photo.id)}
          alt={t('issue.photoAlt', { title: issue.title })}
          loading="lazy"
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-gutter-xs text-warm-taupe">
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

/** Summary card for an issue, linking to its details page. */
export function IssueCard({ issue }: { issue: PublicIssue }) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const ward = issue.ward_details
  const nepali = language === 'ne'
  const category = nepali ? issue.category_details.name_ne : issue.category_details.name_en
  const district = nepali ? ward.district_name_ne : ward.district_name
  const municipality = nepali ? ward.municipality_name_ne : ward.municipality_name

  return (
    <Link
      to={`/issues/${issue.id}`}
      className="flex h-full flex-col overflow-hidden rounded-md border border-neutral-border bg-white transition-colors duration-150 hover:border-clay-beige hover:shadow-sm"
    >
      <IssuePhoto issue={issue} />
      <div className="flex flex-1 flex-col gap-gutter-sm p-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <span className="text-label-sm text-warm-taupe">{category}</span>
          <StatusBadge status={issue.status} />
        </div>
        <h3 className="text-title-lg text-main-text">{issue.title}</h3>
        <dl className="mt-auto flex flex-col gap-1 border-t border-neutral-border pt-gutter-sm">
          <div className="flex items-center justify-between gap-gutter-sm">
            <dt className="sr-only">{t('issue.location')}</dt>
            <dd className="text-label-sm text-main-text">{district} · {municipality}</dd>
          </div>
          <div className="flex items-center justify-between gap-gutter-sm">
            <dt className="sr-only">{t('issue.wardAndDate')}</dt>
            <dd className="text-label-sm text-warm-taupe">{t('issue.ward', { number: formatNumber(ward.ward_number, language) })}</dd>
            <dd className="text-label-sm text-warm-taupe tabular-nums">
              <time dateTime={issue.created_at}>{formatDate(issue.created_at, { calendar, language })}</time>
            </dd>
          </div>
        </dl>
      </div>
    </Link>
  )
}
