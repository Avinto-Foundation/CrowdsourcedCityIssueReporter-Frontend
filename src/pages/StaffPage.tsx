import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'

import { ErrorMessage } from '../components/forms/ErrorMessage'
import { SelectField } from '../components/forms/SelectField'
import { StatusBadge } from '../components/issues/StatusBadge'
import { PriorityBadge } from '../components/staff/PriorityBadge'
import { StaffOnly } from '../components/staff/StaffOnly'
import { buttonClass, textLinkClass } from '../components/ui/buttonStyles'
import { formatDate, formatNumber } from '../lib/dates'
import { ISSUES_PAGE_SIZE, REGISTER_DIGITS } from '../lib/issues'
import { usePreferences } from '../lib/preferences'
import { useSession } from '../lib/session'
import { isAdmin, ISSUE_PRIORITIES, listAdminIssues, listAssignedIssues, type StaffIssue, type StaffIssueFilters } from '../lib/staff'
import { ISSUE_STATUSES, type IssuePriority, type IssueStatus } from '../lib/types'
import { useAsync } from '../lib/useAsync'

/** Open reports not updated for this many days count as waiting. */
const WAITING_DAYS = 7

function readFilters(params: URLSearchParams, admin: boolean): StaffIssueFilters & { page: number } {
  const status = params.get('status')
  const priority = params.get('priority')
  const page = Number(params.get('page'))
  return {
    page: Number.isInteger(page) && page > 1 ? page : 1,
    status: ISSUE_STATUSES.includes(status as IssueStatus) ? (status as IssueStatus) : undefined,
    priority: ISSUE_PRIORITIES.includes(priority as IssuePriority) ? (priority as IssuePriority) : undefined,
    unassigned: admin && params.get('assignment') === 'unassigned' ? true : undefined,
    inactive_days: admin && params.get('waiting') === '1' ? WAITING_DAYS : undefined,
  }
}

/** Staff and admins' list of the reports they look after. */
export function StaffPage() {
  return (
    <StaffOnly>
      <StaffList />
    </StaffOnly>
  )
}

function StaffList() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const { user } = useSession()
  const admin = isAdmin(user)
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params, admin)
  const { page } = filters
  const query = { ...filters, page: page > 1 ? page : undefined }
  const issues = useAsync((signal) => (admin ? listAdminIssues(query, signal) : listAssignedIssues(query, signal)), [admin, query])
  const totalPages = issues.status === 'success' ? Math.max(1, Math.ceil(issues.data.count / ISSUES_PAGE_SIZE)) : 1
  const filtered = ['status', 'priority', 'assignment', 'waiting'].some((key) => params.get(key))

  function update(changes: Record<string, string>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    next.delete('page')
    setParams(next)
  }

  function pageLink(number: number): string {
    const next = new URLSearchParams(params)
    if (number > 1) next.set('page', String(number))
    else next.delete('page')
    const search = next.toString()
    return search ? `/staff?${search}` : '/staff'
  }

  let heading = t('staff.assignedTitle')
  let description = t('staff.assignedDescription')
  if (user?.role === 'District Admin') {
    heading = t('staff.districtTitle')
    description = t('staff.districtDescription')
  } else if (user?.role === 'Superadmin') {
    heading = t('staff.allTitle')
    description = t('staff.allDescription')
  }

  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-gutter-lg px-gutter-md py-10 sm:px-page-margin sm:py-14">
      <div className="flex max-w-2xl flex-col gap-gutter-sm">
        <p className="text-label-lg text-muted">{t('staff.workspace')}</p>
        <h1 className="text-headline-lg text-balance text-teal">{heading}</h1>
        <p className="text-body-md text-pretty text-muted">{description}</p>
      </div>

      <section aria-label={t('staff.filtersLabel')} className={`grid grid-cols-1 gap-gutter-md rounded-lg border border-line bg-surface p-gutter-md sm:p-gutter-lg ${admin ? 'sm:grid-cols-2 lg:grid-cols-4' : 'sm:grid-cols-2'}`}>
        <SelectField label={t('issues.status')} name="status" value={filters.status ?? ''} onChange={(event) => update({ status: event.target.value })}>
          <option value="">{t('issues.anyStatus')}</option>
          {ISSUE_STATUSES.map((status) => (
            <option key={status} value={status}>{t(`status.${status}`)}</option>
          ))}
        </SelectField>
        <SelectField label={t('staff.priority')} name="priority" value={filters.priority ?? ''} onChange={(event) => update({ priority: event.target.value })}>
          <option value="">{t('staff.anyPriority')}</option>
          {ISSUE_PRIORITIES.map((priority) => (
            <option key={priority} value={priority}>{t(`staff.priorities.${priority}`)}</option>
          ))}
        </SelectField>
        {admin && (
          <SelectField label={t('staff.assignment')} name="assignment" value={filters.unassigned ? 'unassigned' : ''} onChange={(event) => update({ assignment: event.target.value })}>
            <option value="">{t('staff.anyAssignment')}</option>
            <option value="unassigned">{t('staff.unassignedOnly')}</option>
          </SelectField>
        )}
        {admin && (
          <label className="flex min-h-11 cursor-pointer items-center gap-gutter-sm self-end text-body-md text-ink">
            <input type="checkbox" checked={Boolean(filters.inactive_days)} onChange={(event) => update({ waiting: event.target.checked ? '1' : '' })} className="h-5 w-5 accent-teal" />
            {t('staff.waitingOnly', { days: formatNumber(WAITING_DAYS, language) })}
          </label>
        )}
      </section>

      <section aria-labelledby="staff-results" aria-busy={issues.status === 'loading'} className="flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
          <h2 id="staff-results" aria-live="polite" className="text-title-lg text-ink">
            {issues.status === 'success'
              ? t('issues.count', { count: issues.data.count, number: formatNumber(issues.data.count, language) })
              : <span className="text-muted">{t('home.finder.loading')}</span>}
          </h2>
          {filtered && <Link to="/staff" className={textLinkClass}>{t('issues.clear')}</Link>}
        </div>

        {issues.status === 'error' && <ErrorMessage size="md">{t('issues.error')}</ErrorMessage>}

        {issues.status === 'success' && issues.data.results.length === 0 && (
          <p className="rounded-lg border border-line bg-surface px-gutter-lg py-gutter-xl text-body-md text-muted">
            {filtered ? t('issues.noMatch') : admin ? t('staff.noneAdmin') : t('staff.noneAssigned')}
          </p>
        )}

        {issues.status === 'success' && issues.data.results.length > 0 && (
          <ul className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface">
            {issues.data.results.map((issue) => (
              <StaffRow key={issue.id} issue={issue} admin={admin} />
            ))}
          </ul>
        )}

        {totalPages > 1 && (
          <nav aria-label={t('issues.pagination.label')} className="flex flex-wrap items-center justify-between gap-gutter-md border-t border-line pt-gutter-lg">
            {page > 1 ? <Link to={pageLink(page - 1)} className={buttonClass('secondary')}>{t('issues.pagination.previous')}</Link> : <span />}
            <p className="text-label-lg text-muted tabular-nums">
              {t('issues.pagination.page', { page: formatNumber(page, language), total: formatNumber(totalPages, language) })}
            </p>
            {page < totalPages ? <Link to={pageLink(page + 1)} className={buttonClass('secondary')}>{t('issues.pagination.next')}</Link> : <span />}
          </nav>
        )}
      </section>
    </div>
  )
}

function StaffRow({ issue, admin }: { issue: StaffIssue; admin: boolean }) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const nepali = language === 'ne'
  const ward = issue.ward_details
  const place = t('issue.place', {
    municipality: nepali ? ward.municipality_name_ne : ward.municipality_name,
    ward: formatNumber(ward.ward_number, language),
  })

  return (
    <li className="border-b border-line last:border-b-0">
      <Link to={`/staff/issues/${issue.id}`} className="flex flex-col gap-gutter-sm px-gutter-md py-gutter-md transition-colors duration-150 hover:bg-subtle sm:px-gutter-lg">
        <span className="flex flex-wrap items-center gap-x-gutter-sm gap-y-1">
          <span className="text-label-sm text-muted tabular-nums">{t('issue.number', { number: formatNumber(issue.id, language, REGISTER_DIGITS) })}</span>
          <StatusBadge status={issue.status} />
          <PriorityBadge priority={issue.priority} />
          {issue.is_hidden && <span className="rounded-full bg-subtle px-2.5 py-0.5 text-label-sm font-semibold text-muted">{t('staff.hidden')}</span>}
        </span>
        <span className="text-title-md text-ink">{issue.title}</span>
        <span className="flex flex-wrap gap-x-gutter-lg gap-y-0.5 text-label-sm text-muted">
          <span>{place}</span>
          {admin && <span>{issue.assigned_to_details ? t('staff.assignedTo', { name: issue.assigned_to_details.full_name }) : t('staff.notAssigned')}</span>}
          <span>{t('staff.updated', { date: formatDate(issue.updated_at, { calendar, language }) })}</span>
        </span>
      </Link>
    </li>
  )
}
