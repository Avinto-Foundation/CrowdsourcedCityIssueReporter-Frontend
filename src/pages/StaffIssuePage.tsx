import { ArrowLeft, EyeOff } from 'lucide-react'
import { lazy, Suspense, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'

import { ErrorMessage } from '../components/forms/ErrorMessage'
import { IssuePhotos } from '../components/issues/IssuePhotos'
import { StatusBadge } from '../components/issues/StatusBadge'
import { PriorityBadge } from '../components/staff/PriorityBadge'
import { StaffHistory } from '../components/staff/StaffHistory'
import { StaffOnly } from '../components/staff/StaffOnly'
import { WorkActions } from '../components/staff/WorkActions'
import { textLinkClass } from '../components/ui/buttonStyles'
import { ApiError } from '../lib/api'
import { formatDate, formatNumber } from '../lib/dates'
import { REGISTER_DIGITS } from '../lib/issues'
import { usePreferences } from '../lib/preferences'
import { getIssueHistory, getStaffIssue, type StaffIssue } from '../lib/staff'
import { useAsync } from '../lib/useAsync'

const LocationView = lazy(() => import('../components/staff/LocationView').then((module) => ({ default: module.LocationView })))

const pageClass = 'mx-auto flex max-w-7xl flex-col gap-gutter-xl px-gutter-md py-10 sm:px-page-margin sm:py-14'

/** A report as the staff and admins responsible for it see it, with their next steps. */
export function StaffIssuePage() {
  return (
    <StaffOnly>
      <StaffIssue />
    </StaffOnly>
  )
}

function BackLink() {
  const { t } = useTranslation()
  return (
    <Link to="/staff" className={`inline-flex items-center gap-1.5 self-start text-label-lg ${textLinkClass}`}>
      <ArrowLeft size={18} aria-hidden="true" />
      {t('staff.back')}
    </Link>
  )
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-label-sm text-muted">{label}</dt>
      <dd className="text-body-md text-ink">{children}</dd>
    </div>
  )
}

function StaffIssue() {
  const { t } = useTranslation()
  const { issueId } = useParams()
  const id = Number(issueId)
  // Bumped after a change, to load the report, history and photos again.
  const [version, setVersion] = useState(0)
  const issue = useAsync((signal) => getStaffIssue(id, signal), [id, version])
  const history = useAsync((signal) => getIssueHistory(id, signal), [id, version])

  if (issue.status === 'loading') {
    return (
      <div className={pageClass}>
        <BackLink />
        <p role="status" className="text-body-md text-muted">{t('issueDetail.loading')}</p>
      </div>
    )
  }

  if (issue.status === 'error') {
    const unavailable = issue.error instanceof ApiError && [403, 404].includes(issue.error.status)
    return (
      <div className={pageClass}>
        <BackLink />
        {unavailable ? (
          <div className="flex max-w-2xl flex-col gap-gutter-sm">
            <h1 className="text-headline-lg text-ink">{t('staff.unavailableTitle')}</h1>
            <p className="text-body-lg text-muted">{t('staff.unavailableMessage')}</p>
          </div>
        ) : (
          <ErrorMessage size="md">{t('issueDetail.error')}</ErrorMessage>
        )}
      </div>
    )
  }

  return <StaffIssueDetails issue={issue.data} history={history} onChanged={() => setVersion((value) => value + 1)} version={version} />
}

function StaffIssueDetails({ issue, history, onChanged, version }: {
  issue: StaffIssue
  history: ReturnType<typeof useAsync<Awaited<ReturnType<typeof getIssueHistory>>>>
  onChanged: () => void
  version: number
}) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const nepali = language === 'ne'
  const ward = issue.ward_details
  const date = (value: string) => formatDate(value, { calendar, language, withTime: true })
  const place = t('issueDetail.placeFull', {
    ward: formatNumber(ward.ward_number, language),
    municipality: nepali ? ward.municipality_name_ne : ward.municipality_name,
    district: nepali ? ward.district_name_ne : ward.district_name,
  })

  return (
    <div className={pageClass}>
      <BackLink />

      <header className="flex flex-col gap-gutter-md border-b border-line pb-gutter-lg">
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="text-label-lg text-muted tabular-nums">{t('issue.number', { number: formatNumber(issue.id, language, REGISTER_DIGITS) })}</span>
          <StatusBadge status={issue.status} />
          <PriorityBadge priority={issue.priority} />
        </div>
        <h1 className="max-w-4xl text-headline-lg text-balance text-ink">{issue.title}</h1>
        <dl className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 lg:grid-cols-3">
          <Fact label={t('issueDetail.category')}>{nepali ? issue.category_details.name_ne : issue.category_details.name_en}</Fact>
          <Fact label={t('issue.location')}>{place}</Fact>
          <Fact label={t('staff.assignee')}>{issue.assigned_to_details?.full_name ?? t('staff.notAssigned')}</Fact>
          <Fact label={t('staff.reporter')}>
            {issue.reporter.full_name}
            <a href={`mailto:${issue.reporter.email}`} className={`block text-label-lg ${textLinkClass}`}>{issue.reporter.email}</a>
          </Fact>
          <Fact label={t('issue.reported')}><time dateTime={issue.created_at}>{date(issue.created_at)}</time></Fact>
          <Fact label={t('issueDetail.updated')}><time dateTime={issue.updated_at}>{date(issue.updated_at)}</time></Fact>
        </dl>
        {!issue.is_hidden && <Link to={`/issues/${issue.id}`} className={`self-start text-label-lg ${textLinkClass}`}>{t('staff.publicPage')}</Link>}
      </header>

      {issue.is_hidden && (
        <div role="status" className="flex gap-gutter-sm rounded-sm border border-marigold/50 bg-marigold-tint px-gutter-md py-3 text-body-md text-ink">
          <EyeOff size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
          <p>{t('staff.hiddenNotice')}</p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-gutter-xl lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-gutter-xl">
          <WorkActions issue={issue} onDone={onChanged} />
          <section aria-labelledby="staff-description" className="flex flex-col gap-gutter-sm">
            <h2 id="staff-description" className="text-title-lg text-teal">{t('issueDetail.description')}</h2>
            <p className="text-body-lg whitespace-pre-line text-pretty text-body">{issue.description}</p>
          </section>
          <section aria-labelledby="staff-location" className="flex flex-col gap-gutter-sm">
            <h2 id="staff-location" className="text-title-lg text-teal">{t('staff.exactLocation')}</h2>
            <Suspense fallback={<div className="h-64 w-full animate-pulse rounded-lg bg-subtle motion-reduce:animate-none" />}>
              <LocationView latitude={Number(issue.latitude)} longitude={Number(issue.longitude)} label={issue.title} />
            </Suspense>
            <p className="text-label-sm text-muted tabular-nums">
              {issue.latitude}, {issue.longitude} ·{' '}
              <a href={`https://www.openstreetmap.org/?mlat=${issue.latitude}&mlon=${issue.longitude}#map=18/${issue.latitude}/${issue.longitude}`} target="_blank" rel="noopener noreferrer" className={textLinkClass}>
                {t('staff.openInMap')}
              </a>
            </p>
          </section>
          <IssuePhotos issueId={issue.id} title={issue.title} reloadKey={version} />
        </div>

        <aside aria-labelledby="staff-history" className="flex flex-col gap-gutter-md self-start rounded-lg border border-line bg-surface p-gutter-md sm:p-gutter-lg">
          <h2 id="staff-history" className="text-title-lg text-ink">{t('staff.historyHeading')}</h2>
          {history.status === 'loading' && <p className="text-body-md text-muted">{t('home.finder.loading')}</p>}
          {history.status === 'error' && <ErrorMessage size="md">{t('staff.historyError')}</ErrorMessage>}
          {history.status === 'success' && <StaffHistory issue={issue} history={history.data} />}
        </aside>
      </div>
    </div>
  )
}
