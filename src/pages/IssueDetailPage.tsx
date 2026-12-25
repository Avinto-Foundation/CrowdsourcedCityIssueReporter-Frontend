import { ArrowLeft, EyeOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation, useParams } from 'react-router'

import { ErrorMessage } from '../components/forms/ErrorMessage'
import { FormAlert } from '../components/forms/FormAlert'
import { FlagIssue } from '../components/issues/FlagIssue'
import { IssueActions } from '../components/issues/IssueActions'
import { IssueComments } from '../components/issues/IssueComments'
import { ResolvedFollowUp } from '../components/issues/ResolvedFollowUp'
import { StatusBadge } from '../components/issues/StatusBadge'
import { STATUS_DOT } from '../components/issues/statusStyles'
import { textLinkClass } from '../components/ui/buttonStyles'
import { ApiError } from '../lib/api'
import { formatDate, formatNumber } from '../lib/dates'
import { getIssue, issueImageUrl, listIssueImages, listStatusHistory, REGISTER_DIGITS } from '../lib/issues'
import { usePreferences } from '../lib/preferences'
import { ISSUE_STATUSES, type IssueImage, type IssueStatus, type PublicIssueDetail } from '../lib/types'
import { useAsync } from '../lib/useAsync'
import type { SubmittedState } from './ReportPage'

const never = () => new Promise<never>(() => {})

const pageClass = 'mx-auto flex max-w-7xl flex-col gap-gutter-xl px-gutter-md py-14 sm:px-page-margin sm:py-section'

function BackLink() {
  const { t } = useTranslation()

  return (
    <Link to="/issues" className={`inline-flex items-center gap-1.5 self-start ${textLinkClass}`}>
      <ArrowLeft size={18} aria-hidden="true" />
      {t('issueDetail.back')}
    </Link>
  )
}

/** A group of photos; each opens at full size in a new tab. */
function PhotoGroup({ heading, photos, altKey, title }: { heading: string; photos: IssueImage[]; altKey: string; title: string }) {
  const { t } = useTranslation()
  const { language } = usePreferences()

  return (
    <div className="flex flex-col gap-gutter-sm">
      <h3 className="text-title-md text-ink">{heading}</h3>
      <ul className="grid grid-cols-2 gap-gutter-sm sm:grid-cols-3">
        {photos.map((photo, index) => (
          <li key={photo.id}>
            <a
              href={issueImageUrl(photo.id)}
              target="_blank"
              rel="noopener noreferrer"
              className="block aspect-[4/3] overflow-hidden rounded-sm border border-line bg-subtle transition-opacity duration-150 hover:opacity-90"
            >
              <img
                src={issueImageUrl(photo.id)}
                alt={t(altKey, { number: formatNumber(index + 1, language), title })}
                loading="lazy"
                className="h-full w-full object-cover"
              />
              <span className="sr-only"> ({t('issueDetail.openPhoto')})</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Photos({ issue }: { issue: PublicIssueDetail }) {
  const { t } = useTranslation()
  const images = useAsync((signal) => listIssueImages(issue.id, signal), [issue.id])

  let content
  if (images.status === 'loading') {
    content = <div className="aspect-[4/3] w-full animate-pulse rounded-sm bg-subtle motion-reduce:animate-none sm:aspect-[3/1]" />
  } else if (images.status === 'error') {
    content = <ErrorMessage size="md">{t('issueDetail.photosError')}</ErrorMessage>
  } else {
    const reporter = images.data.results.filter((image) => image.image_type === 'Reporter')
    const progress = images.data.results.filter((image) => image.image_type === 'Progress')
    content = reporter.length + progress.length === 0
      ? <p className="text-body-md text-muted">{t('issueDetail.noPhotos')}</p>
      : (
        <>
          {reporter.length > 0 && <PhotoGroup heading={t('issueDetail.reporterPhotos')} photos={reporter} altKey="issueDetail.photoAlt" title={issue.title} />}
          {progress.length > 0 && <PhotoGroup heading={t('issueDetail.progressPhotos')} photos={progress} altKey="issueDetail.progressPhotoAlt" title={issue.title} />}
        </>
      )
  }

  return (
    <section aria-labelledby="photos-heading" className="flex flex-col gap-gutter-md">
      <h2 id="photos-heading" className="text-title-lg text-teal">{t('issueDetail.photos')}</h2>
      {content}
    </section>
  )
}

interface TimelineEntry {
  key: string
  status: IssueStatus
  label: string
  note?: string
  at: string
}

/** Each step the report has reached: its submission, then every recorded change. */
function Timeline({ issue }: { issue: PublicIssueDetail }) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const history = useAsync((signal) => listStatusHistory(issue.id, signal), [issue.id])

  let content
  if (history.status === 'loading') {
    content = <div className="h-40 animate-pulse rounded-sm bg-subtle motion-reduce:animate-none" />
  } else if (history.status === 'error') {
    content = <ErrorMessage size="md">{t('issueDetail.historyError')}</ErrorMessage>
  } else {
    const entries: TimelineEntry[] = [
      { key: 'submitted', status: 'Submitted', label: t('status.Submitted'), at: issue.created_at },
      ...history.data.map((entry): TimelineEntry => {
        if (entry.entry_type === 'Reopen Rejected') {
          return { key: String(entry.id), status: entry.new_status, label: t('issueDetail.reopenRejected'), at: entry.created_at }
        }
        // A step back in the usual order means the report was reopened.
        const reopened = ISSUE_STATUSES.indexOf(entry.new_status) < ISSUE_STATUSES.indexOf(entry.previous_status)
        return {
          key: String(entry.id),
          status: entry.new_status,
          label: t(`status.${entry.new_status}`),
          note: reopened ? t('issueDetail.reopened') : undefined,
          at: entry.created_at,
        }
      }),
    ]

    content = (
      <ol className="flex flex-col">
        {entries.map((entry, index) => (
          <li key={entry.key} className="relative flex gap-gutter-md pb-gutter-lg last:pb-0">
            {index < entries.length - 1 && (
              <span aria-hidden="true" className="absolute top-5 bottom-0 left-[7px] w-0.5 bg-line-strong" />
            )}
            <span aria-hidden="true" className={`relative mt-1.5 h-4 w-4 shrink-0 rounded-full ring-4 ring-surface ${STATUS_DOT[entry.status]}`} />
            <div className="flex flex-col gap-0.5">
              <p className="text-title-md text-ink">
                {entry.label}
                {entry.note && <span className="ml-gutter-sm text-label-sm font-semibold text-brick">{entry.note}</span>}
              </p>
              <time dateTime={entry.at} className="text-label-sm text-muted tabular-nums">
                {formatDate(entry.at, { calendar, language, withTime: true })}
              </time>
            </div>
          </li>
        ))}
      </ol>
    )
  }

  return (
    <section aria-labelledby="timeline-heading" className="flex flex-col gap-gutter-md rounded-lg border border-line bg-surface p-gutter-md sm:p-gutter-lg">
      <div className="flex flex-col gap-1">
        <h2 id="timeline-heading" className="text-title-lg text-teal">{t('issueDetail.timeline')}</h2>
        <p className="text-label-sm text-muted">{t('issueDetail.timelineDescription')} {t('footer.timeNote')}</p>
      </div>
      {content}
    </section>
  )
}

/** Confirmation shown once, right after the resident sends the report. */
function SubmittedNotice({ issue }: { issue: PublicIssueDetail }) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const state = useLocation().state as Partial<SubmittedState> | null
  if (!state?.submitted) return null
  const failed = state.photosFailed ?? 0

  return (
    <FormAlert tone="success">
      <p className="font-semibold">{t('submitted.title')}</p>
      <p>{t('submitted.message', { number: t('issue.number', { number: formatNumber(issue.id, language, REGISTER_DIGITS) }) })}</p>
      {failed > 0 && <p className="text-wine">{t('submitted.photosFailed', { count: failed, number: formatNumber(failed, language) })}</p>}
    </FormAlert>
  )
}

function IssueDetails({ issue }: { issue: PublicIssueDetail }) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const nepali = language === 'ne'
  const ward = issue.ward_details
  const place = t('issueDetail.placeFull', {
    municipality: nepali ? ward.municipality_name_ne : ward.municipality_name,
    ward: formatNumber(ward.ward_number, language),
    district: nepali ? ward.district_name_ne : ward.district_name,
  })
  const facts = [
    { term: t('issueDetail.category'), value: nepali ? issue.category_details.name_ne : issue.category_details.name_en },
    { term: t('issue.location'), value: place },
    { term: t('issue.reported'), value: <time dateTime={issue.created_at}>{formatDate(issue.created_at, { calendar, language })}</time> },
    { term: t('issueDetail.updated'), value: <time dateTime={issue.updated_at}>{formatDate(issue.updated_at, { calendar, language })}</time> },
  ]

  return (
    <article className={pageClass}>
      <BackLink />
      <SubmittedNotice issue={issue} />
      {issue.is_hidden && (
        <div role="status" className="flex gap-gutter-sm rounded-sm border border-marigold/50 bg-marigold-tint px-gutter-md py-3 text-body-md text-ink">
          <EyeOff size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
          <div className="flex flex-col gap-0.5">
            <p className="font-semibold">{t('issueDetail.hiddenTitle')}</p>
            <p>{t('issueDetail.hiddenMessage')}</p>
          </div>
        </div>
      )}

      <header className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="text-label-lg text-muted tabular-nums">
            {t('issue.number', { number: formatNumber(issue.id, language, REGISTER_DIGITS) })}
          </span>
          <StatusBadge status={issue.status} />
        </div>
        <h1 className="max-w-4xl text-headline-lg text-balance text-ink">{issue.title}</h1>
        <dl className="grid grid-cols-1 gap-gutter-md border-y border-line py-gutter-md sm:grid-cols-2 lg:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.term} className="flex flex-col gap-0.5">
              <dt className="text-label-sm text-muted">{fact.term}</dt>
              <dd className="text-body-md text-ink">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="grid grid-cols-1 gap-gutter-xl lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-gutter-xl">
          <section aria-labelledby="description-heading" className="flex flex-col gap-gutter-sm">
            <h2 id="description-heading" className="text-title-lg text-teal">{t('issueDetail.description')}</h2>
            <p className="max-w-prose text-body-lg whitespace-pre-line text-pretty text-body">{issue.description}</p>
          </section>
          <IssueActions issue={issue} />
          <ResolvedFollowUp issue={issue} />
          <Photos issue={issue} />
          <IssueComments issueId={issue.id} hidden={issue.is_hidden} />
          <FlagIssue issue={issue} />
        </div>
        <div>
          <Timeline issue={issue} />
        </div>
      </div>
    </article>
  )
}

/** One public report: its details, photos and progress. */
export function IssueDetailPage() {
  const { t } = useTranslation()
  const { issueId } = useParams()
  const id = issueId && /^[1-9]\d*$/.test(issueId) ? Number(issueId) : undefined
  const issue = useAsync((signal) => (id ? getIssue(id, signal) : never()), [id])
  const notFound = !id || (issue.status === 'error' && issue.error instanceof ApiError && issue.error.status === 404)

  if (notFound) {
    return (
      <div className={pageClass}>
        <BackLink />
        <div className="flex max-w-2xl flex-col gap-gutter-md">
          <h1 className="text-headline-lg text-ink">{t('issueDetail.notFoundTitle')}</h1>
          <p className="text-body-lg text-muted">{t('issueDetail.notFoundMessage')}</p>
        </div>
      </div>
    )
  }

  if (issue.status === 'success') {
    return <IssueDetails issue={issue.data} />
  }

  return (
    <div className={pageClass} aria-busy={issue.status === 'loading'}>
      <BackLink />
      {issue.status === 'loading' && (
        <>
          <p className="sr-only" role="status">{t('issueDetail.loading')}</p>
          <div aria-hidden="true" className="flex flex-col gap-gutter-md">
            <div className="h-6 w-40 animate-pulse rounded-sm bg-subtle motion-reduce:animate-none" />
            <div className="h-12 w-3/4 animate-pulse rounded-sm bg-subtle motion-reduce:animate-none" />
            <div className="h-24 animate-pulse rounded-sm bg-subtle motion-reduce:animate-none" />
          </div>
        </>
      )}
      {issue.status === 'error' && <ErrorMessage size="md" role="alert">{t('issueDetail.error')}</ErrorMessage>}
    </div>
  )
}
