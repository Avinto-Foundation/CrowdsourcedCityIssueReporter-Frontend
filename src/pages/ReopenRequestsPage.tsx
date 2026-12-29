import { LoaderCircle } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'

import { ErrorMessage } from '../components/forms/ErrorMessage'
import { SelectField } from '../components/forms/SelectField'
import { inputClass } from '../components/forms/TextField'
import { StatusBadge } from '../components/issues/StatusBadge'
import { AdminOnly } from '../components/staff/AdminOnly'
import { ListPager } from '../components/staff/ListPager'
import { PriorityBadge } from '../components/staff/PriorityBadge'
import { buttonClass, textLinkClass } from '../components/ui/buttonStyles'
import { formatDate, formatNumber } from '../lib/dates'
import { errorsFromRequest, FORM_ERROR_KEY } from '../lib/formErrors'
import { REGISTER_DIGITS } from '../lib/issues'
import { announceModerationChange, listReopenRequests, REOPEN_STATUSES, type AdminReopenRequest, type ReopenStatus } from '../lib/moderation'
import { usePageNumber } from '../lib/usePageNumber'
import { usePreferences } from '../lib/preferences'
import { reviewReopenRequest } from '../lib/staff'
import { useAsync, useKeptWhileLoading } from '../lib/useAsync'

/** Admins decide on reporters' requests to reopen resolved reports. */
export function ReopenRequestsPage() {
  const { t } = useTranslation()
  return (
    <AdminOnly message={t('moderation.reopen.onlyAdmins')}>
      <ReopenList />
    </AdminOnly>
  )
}

function ReopenList() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const [params, setParams] = useSearchParams()
  const page = usePageNumber()
  const statusParam = params.get('status')
  const status: ReopenStatus | undefined = statusParam === 'all' ? undefined : REOPEN_STATUSES.includes(statusParam as ReopenStatus) ? (statusParam as ReopenStatus) : 'Pending'
  const [version, setVersion] = useState(0)
  const [message, setMessage] = useState('')
  const requests = useKeptWhileLoading(useAsync((signal) => listReopenRequests({ status, page: page > 1 ? page : undefined }, signal), [status, page, version]))

  function changed(text: string) {
    setMessage(text)
    setVersion((value) => value + 1)
    announceModerationChange()
  }

  return (
    <div className="mx-(--page-mx) flex max-w-7xl flex-col gap-gutter-lg px-gutter-md py-(--page-pad-y) sm:px-page-margin">
      <div className="flex flex-col gap-gutter-md sm:flex-row sm:items-end sm:justify-between">
        <div className="flex max-w-2xl flex-col gap-gutter-sm">
          <h1 className="text-headline-lg text-balance text-teal">{t('moderation.reopen.title')}</h1>
          <p className="text-body-md text-pretty text-muted">{t('moderation.reopen.description')}</p>
        </div>
        <div className="sm:w-56">
          <SelectField
            label={t('moderation.reopen.status')}
            name="status"
            value={status ?? 'all'}
            onChange={(event) => {
              const next = new URLSearchParams(params)
              if (event.target.value === 'Pending') next.delete('status')
              else next.set('status', event.target.value)
              next.delete('page')
              setParams(next)
            }}
          >
            {REOPEN_STATUSES.map((option) => <option key={option} value={option}>{t(`moderation.reopen.statuses.${option}`)}</option>)}
            <option value="all">{t('moderation.reopen.statuses.all')}</option>
          </SelectField>
        </div>
      </div>

      <p role="status" className={message ? 'rounded-sm bg-leaf-tint px-gutter-md py-3 text-body-md text-leaf' : 'sr-only'}>{message}</p>

      <section aria-labelledby="reopen-results" aria-busy={requests.status === 'loading'} className="flex flex-col gap-gutter-md">
        <h2 id="reopen-results" className="text-title-lg text-ink">
          {requests.status === 'success'
            ? t('moderation.reopen.count', { count: requests.data.count, number: formatNumber(requests.data.count, language) })
            : <span className="text-muted">{t('home.finder.loading')}</span>}
        </h2>
        {requests.status === 'error' && <ErrorMessage size="md">{t('moderation.reopen.error')}</ErrorMessage>}
        {requests.status === 'success' && requests.data.results.length === 0 && (
          <p className="rounded-lg border border-line bg-surface px-gutter-lg py-gutter-xl text-body-md text-muted">
            {status === 'Pending' ? t('moderation.reopen.nonePending') : t('moderation.reopen.noMatch')}
          </p>
        )}
        {requests.status === 'success' && requests.data.results.length > 0 && (
          <ul className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface">
            {requests.data.results.map((request) => <ReopenRow key={request.id} request={request} onChanged={changed} />)}
          </ul>
        )}
        {requests.status === 'success' && <ListPager count={requests.data.count} />}
      </section>
    </div>
  )
}

function ReopenRow({ request, onChanged }: { request: AdminReopenRequest; onChanged: (message: string) => void }) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const remarksId = useId()
  const [remarks, setRemarks] = useState('')
  const [busy, setBusy] = useState<'Approved' | 'Rejected' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const date = (value: string) => formatDate(value, { calendar, language })

  async function decide(decision: 'Approved' | 'Rejected') {
    setBusy(decision)
    setError(null)
    try {
      await reviewReopenRequest(request.id, decision, remarks.trim())
      onChanged(t(`moderation.reopen.done.${decision}`, { title: request.issue.title }))
    } catch (failure) {
      const found = errorsFromRequest(failure, t)
      setError(found[FORM_ERROR_KEY] ?? Object.values(found)[0])
    } finally {
      // The row stays on screen while the list reloads.
      setBusy(null)
    }
  }

  const spinner = (decision: 'Approved' | 'Rejected') => busy === decision && <LoaderCircle size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />

  return (
    <li className="flex flex-col gap-gutter-md border-b border-line px-gutter-md py-gutter-md last:border-b-0 sm:px-gutter-lg">
      <div className="flex flex-col gap-1.5">
        <span className="flex flex-wrap items-center gap-x-gutter-sm gap-y-1">
          <span className="text-label-sm text-muted tabular-nums">{t('issue.number', { number: formatNumber(request.issue.id, language, REGISTER_DIGITS) })}</span>
          <StatusBadge status={request.issue.status} />
          <PriorityBadge priority={request.issue.priority} />
        </span>
        <Link to={`/staff/issues/${request.issue.id}`} className={`self-start text-title-md ${textLinkClass}`}>{request.issue.title}</Link>
      </div>

      <div className="flex flex-col gap-1 rounded-sm bg-paper px-gutter-md py-gutter-sm">
        <p className="text-label-lg text-ink">{t('moderation.reopen.reason')}</p>
        <p className="text-body-md whitespace-pre-line text-body">“{request.reason}”</p>
        <p className="text-label-sm text-muted">
          {request.requested_by
            ? t('moderation.reopen.requestedBy', { name: request.requested_by.full_name, date: date(request.created_at) })
            : t('moderation.reopen.requestedOn', { date: date(request.created_at) })}
        </p>
      </div>

      {request.status === 'Pending' ? (
        <div className="flex flex-col gap-gutter-sm">
          <label htmlFor={remarksId} className="text-label-lg text-ink">
            {t('moderation.remarks')} <span className="font-normal text-muted">{t('form.optional')}</span>
          </label>
          <textarea id={remarksId} rows={2} value={remarks} onChange={(event) => setRemarks(event.target.value)} className={`${inputClass} resize-y border-line-strong`} />
          <div className="flex flex-wrap gap-gutter-sm">
            <button type="button" disabled={busy !== null} onClick={() => decide('Approved')} className={buttonClass('primary', 'sm')}>
              {spinner('Approved')}{t('moderation.reopen.approve')}
            </button>
            <button type="button" disabled={busy !== null} onClick={() => decide('Rejected')} className={buttonClass('secondary', 'sm')}>
              {spinner('Rejected')}{t('moderation.reopen.reject')}
            </button>
          </div>
          <p className="text-label-sm text-muted">{t('moderation.reopen.hint')}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-1 text-body-md">
          <p className="text-ink">
            <span className="font-semibold">{t(`moderation.reopen.statuses.${request.status}`)}</span>
            {request.reviewed_at && ` · ${request.reviewed_by
              ? t('moderation.byOn', { name: request.reviewed_by.full_name, date: date(request.reviewed_at) })
              : date(request.reviewed_at)}`}
          </p>
          {request.review_remarks && <p className="text-muted">{t('moderation.remarksValue', { remarks: request.review_remarks })}</p>}
        </div>
      )}

      {error && <ErrorMessage>{error}</ErrorMessage>}
    </li>
  )
}
