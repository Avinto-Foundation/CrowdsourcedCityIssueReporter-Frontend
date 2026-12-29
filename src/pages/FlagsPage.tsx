import { Eye, LoaderCircle } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'

import { ErrorMessage } from '../components/forms/ErrorMessage'
import { SelectField } from '../components/forms/SelectField'
import { inputClass } from '../components/forms/TextField'
import { StatusBadge } from '../components/issues/StatusBadge'
import { AdminOnly } from '../components/staff/AdminOnly'
import { ListPager } from '../components/staff/ListPager'
import { buttonClass, textLinkClass } from '../components/ui/buttonStyles'
import { formatDate, formatNumber } from '../lib/dates'
import { errorsFromRequest, FORM_ERROR_KEY } from '../lib/formErrors'
import { REGISTER_DIGITS } from '../lib/issues'
import { announceModerationChange, FLAG_STATUSES, listFlags, reviewFlag, setIssueHidden, type FlagDecision, type FlagStatus, type IssueFlag } from '../lib/moderation'
import { usePageNumber } from '../lib/usePageNumber'
import { usePreferences } from '../lib/preferences'
import { FLAG_REASONS, type FlagReason } from '../lib/types'
import { useAsync, useKeptWhileLoading } from '../lib/useAsync'

/** Admins review the flags residents raise on reports. */
export function FlagsPage() {
  const { t } = useTranslation()
  return (
    <AdminOnly message={t('moderation.flags.onlyAdmins')}>
      <FlagList />
    </AdminOnly>
  )
}

function FlagList() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const [params, setParams] = useSearchParams()
  const page = usePageNumber()
  // Pending flags are what needs doing, so they are shown unless another choice is made.
  const statusParam = params.get('status')
  const status: FlagStatus | undefined = statusParam === 'all' ? undefined : FLAG_STATUSES.includes(statusParam as FlagStatus) ? (statusParam as FlagStatus) : 'Pending'
  const reasonParam = params.get('reason')
  const reason = FLAG_REASONS.includes(reasonParam as FlagReason) ? (reasonParam as FlagReason) : undefined
  const [version, setVersion] = useState(0)
  const [message, setMessage] = useState('')
  const flags = useKeptWhileLoading(useAsync((signal) => listFlags({ status, reason, page: page > 1 ? page : undefined }, signal), [status, reason, page, version]))

  function update(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('page')
    setParams(next)
  }

  function changed(text: string) {
    setMessage(text)
    setVersion((value) => value + 1)
    announceModerationChange()
  }

  return (
    <div className="mx-(--page-mx) flex max-w-7xl flex-col gap-gutter-lg px-gutter-md py-(--page-pad-y) sm:px-page-margin">
      <div className="flex max-w-2xl flex-col gap-gutter-sm">
        <h1 className="text-headline-lg text-balance text-teal">{t('moderation.flags.title')}</h1>
        <p className="text-body-md text-pretty text-muted">{t('moderation.flags.description')}</p>
      </div>

      <section aria-label={t('moderation.flags.filtersLabel')} className="grid grid-cols-1 gap-gutter-md rounded-lg border border-line bg-surface p-gutter-md sm:grid-cols-2 sm:p-gutter-lg lg:max-w-3xl">
        <SelectField label={t('moderation.flags.status')} name="status" value={status ?? 'all'} onChange={(event) => update('status', event.target.value === 'Pending' ? '' : event.target.value)}>
          {FLAG_STATUSES.map((option) => <option key={option} value={option}>{t(`moderation.flags.statuses.${option}`)}</option>)}
          <option value="all">{t('moderation.flags.statuses.all')}</option>
        </SelectField>
        <SelectField label={t('moderation.flags.reason')} name="reason" value={reason ?? ''} onChange={(event) => update('reason', event.target.value)}>
          <option value="">{t('moderation.flags.anyReason')}</option>
          {FLAG_REASONS.map((option) => <option key={option} value={option}>{t(`actions.flag.reasons.${option}`)}</option>)}
        </SelectField>
      </section>

      <p role="status" className={message ? 'rounded-sm bg-leaf-tint px-gutter-md py-3 text-body-md text-leaf' : 'sr-only'}>{message}</p>

      <section aria-labelledby="flags-results" aria-busy={flags.status === 'loading'} className="flex flex-col gap-gutter-md">
        <h2 id="flags-results" className="text-title-lg text-ink">
          {flags.status === 'success'
            ? t('moderation.flags.count', { count: flags.data.count, number: formatNumber(flags.data.count, language) })
            : <span className="text-muted">{t('home.finder.loading')}</span>}
        </h2>
        {flags.status === 'error' && <ErrorMessage size="md">{t('moderation.flags.error')}</ErrorMessage>}
        {flags.status === 'success' && flags.data.results.length === 0 && (
          <p className="rounded-lg border border-line bg-surface px-gutter-lg py-gutter-xl text-body-md text-muted">
            {status === 'Pending' && !reason ? t('moderation.flags.nonePending') : t('moderation.flags.noMatch')}
          </p>
        )}
        {flags.status === 'success' && flags.data.results.length > 0 && (
          <ul className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface">
            {flags.data.results.map((flag) => <FlagRow key={flag.id} flag={flag} onChanged={changed} />)}
          </ul>
        )}
        {flags.status === 'success' && <ListPager count={flags.data.count} />}
      </section>
    </div>
  )
}

function FlagRow({ flag, onChanged }: { flag: IssueFlag; onChanged: (message: string) => void }) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const notesId = useId()
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState<FlagDecision | 'restore' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const date = (value: string) => formatDate(value, { calendar, language })

  async function run(action: FlagDecision | 'restore') {
    setBusy(action)
    setError(null)
    try {
      if (action === 'restore') await setIssueHidden(flag.issue.id, false)
      else await reviewFlag(flag.id, action, notes.trim())
      onChanged(t(`moderation.flags.done.${action}`, { title: flag.issue.title }))
    } catch (failure) {
      const found = errorsFromRequest(failure, t)
      setError(found[FORM_ERROR_KEY] ?? Object.values(found)[0])
    } finally {
      // The row stays on screen while the list reloads.
      setBusy(null)
    }
  }

  const spinner = (action: FlagDecision | 'restore') => busy === action && <LoaderCircle size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />

  return (
    <li className="flex flex-col gap-gutter-md border-b border-line px-gutter-md py-gutter-md last:border-b-0 sm:px-gutter-lg">
      <div className="flex flex-col gap-1.5">
        <span className="flex flex-wrap items-center gap-x-gutter-sm gap-y-1">
          <span className="text-label-sm text-muted tabular-nums">{t('issue.number', { number: formatNumber(flag.issue.id, language, REGISTER_DIGITS) })}</span>
          <StatusBadge status={flag.issue.status} />
          {flag.issue.is_hidden && <span className="rounded-full bg-subtle px-2.5 py-0.5 text-label-sm font-semibold text-muted">{t('staff.hidden')}</span>}
        </span>
        <Link to={`/staff/issues/${flag.issue.id}`} className={`self-start text-title-md ${textLinkClass}`}>{flag.issue.title}</Link>
      </div>

      <div className="flex flex-col gap-1 rounded-sm bg-paper px-gutter-md py-gutter-sm">
        <p className="text-label-lg text-ink">{t('moderation.flags.flaggedAs', { reason: t(`actions.flag.reasons.${flag.reason}`) })}</p>
        {flag.details && <p className="text-body-md whitespace-pre-line text-body">“{flag.details}”</p>}
        <p className="text-label-sm text-muted">
          {flag.flagged_by
            ? t('moderation.flags.flaggedBy', { name: flag.flagged_by.full_name, date: date(flag.created_at) })
            : t('moderation.flags.flaggedOn', { date: date(flag.created_at) })}
        </p>
      </div>

      {flag.status === 'Pending' ? (
        <div className="flex flex-col gap-gutter-sm">
          <label htmlFor={notesId} className="text-label-lg text-ink">
            {t('moderation.notes')} <span className="font-normal text-muted">{t('form.optional')}</span>
          </label>
          <textarea id={notesId} rows={2} value={notes} onChange={(event) => setNotes(event.target.value)} className={`${inputClass} resize-y border-line-strong`} />
          <div className="flex flex-wrap gap-gutter-sm">
            {!flag.issue.is_hidden && (
              <button type="button" disabled={busy !== null} onClick={() => run('hide')} className={buttonClass('primary', 'sm')}>
                {spinner('hide')}{t('moderation.flags.hide')}
              </button>
            )}
            <button type="button" disabled={busy !== null} onClick={() => run('review')} className={buttonClass('secondary', 'sm')}>
              {spinner('review')}{t('moderation.flags.review')}
            </button>
            <button type="button" disabled={busy !== null} onClick={() => run('dismiss')} className={buttonClass('secondary', 'sm')}>
              {spinner('dismiss')}{t('moderation.flags.dismiss')}
            </button>
          </div>
          <p className="text-label-sm text-muted">{flag.issue.is_hidden ? t('moderation.flags.alreadyHidden') : t('moderation.flags.hideHint')}</p>
        </div>
      ) : (
        <div className="flex flex-col gap-1 text-body-md">
          <p className="text-ink">
            <span className="font-semibold">{t(`moderation.flags.statuses.${flag.status}`)}</span>
            {flag.reviewed_at && ` · ${flag.reviewed_by
              ? t('moderation.byOn', { name: flag.reviewed_by.full_name, date: date(flag.reviewed_at) })
              : date(flag.reviewed_at)}`}
          </p>
          {flag.review_notes && <p className="text-muted">{t('moderation.notesValue', { notes: flag.review_notes })}</p>}
        </div>
      )}

      {flag.issue.is_hidden && (
        <button type="button" disabled={busy !== null} onClick={() => run('restore')} className={`${buttonClass('secondary', 'sm')} self-start`}>
          {busy === 'restore' ? spinner('restore') : <Eye size={16} aria-hidden="true" />}
          {t('moderation.flags.restore')}
        </button>
      )}

      {error && <ErrorMessage>{error}</ErrorMessage>}
    </li>
  )
}
