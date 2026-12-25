import { Star } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { formatDate, formatNumber } from '../../lib/dates'
import { giveFeedback, requestReopen } from '../../lib/interactions'
import { usePreferences } from '../../lib/preferences'
import type { PublicIssueDetail } from '../../lib/types'
import { ErrorMessage } from '../forms/ErrorMessage'
import { FormAlert } from '../forms/FormAlert'
import { inputClass } from '../forms/TextField'
import { buttonClass } from '../ui/buttonStyles'
import { actionError, useCanInteract } from './interactionUtils'

const RATINGS = [1, 2, 3, 4, 5] as const

/**
 * For the reporter of a resolved or closed report: ask for it to be reopened
 * (Resolved only, within 7 days) and rate how well it was fixed (once).
 * Nobody else sees it.
 */
export function ResolvedFollowUp({ issue }: { issue: PublicIssueDetail }) {
  const { t } = useTranslation()
  const canInteract = useCanInteract()
  const id = useId()

  if (!canInteract || !issue.is_reporter || issue.is_hidden) return null
  if (issue.status !== 'Resolved' && issue.status !== 'Closed') return null

  return (
    <section aria-labelledby={`${id}-heading`} className="flex flex-col gap-gutter-lg rounded-lg border border-line bg-surface p-gutter-md sm:p-gutter-lg">
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-heading`} className="text-title-lg text-ink">{t('actions.followUp.heading')}</h2>
        <p className="text-body-sm text-muted">{t('actions.followUp.description')}</p>
      </div>
      {issue.status === 'Resolved' && <ReopenRequest issue={issue} />}
      <Feedback issue={issue} />
    </section>
  )
}

function ReopenRequest({ issue }: { issue: PublicIssueDetail }) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const id = useId()
  // Checked once, when the page opens.
  const [openedAt] = useState(() => Date.now())
  const [state, setState] = useState<'closed' | 'open' | 'sent'>(issue.has_pending_reopen_request ? 'sent' : 'closed')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (state === 'sent') {
    return <FormAlert tone="success">{t('actions.followUp.reopenSent')}</FormAlert>
  }

  if (!issue.reopen_deadline) return null
  const deadline = formatDate(issue.reopen_deadline, { calendar, language, withTime: true })

  if (new Date(issue.reopen_deadline).getTime() < openedAt) {
    return <p className="text-body-md text-muted">{t('actions.followUp.reopenEnded', { date: deadline })}</p>
  }

  if (state === 'closed') {
    return (
      <div className="flex flex-col items-start gap-gutter-sm border-b border-line pb-gutter-lg">
        <p className="text-body-md text-ink">{t('actions.followUp.reopenPrompt', { date: deadline })}</p>
        <button type="button" aria-expanded="false" onClick={() => setState('open')} className={buttonClass('secondary', 'sm')}>
          {t('actions.followUp.reopenOpen')}
        </button>
      </div>
    )
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!reason.trim()) {
      setError(t('actions.followUp.reopenRequired'))
      document.getElementById(`${id}-reason`)?.focus()
      return
    }
    setBusy(true)
    try {
      await requestReopen(issue.id, reason.trim())
      setState('sent')
    } catch (failure) {
      setError(actionError(failure, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-gutter-md border-b border-line pb-gutter-lg">
      <p className="text-body-md text-ink">{t('actions.followUp.reopenPrompt', { date: deadline })}</p>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-reason`} className="text-label-lg text-ink">{t('actions.followUp.reopenReason')}</label>
        <p id={`${id}-hint`} className="text-label-sm text-muted">{t('actions.followUp.reopenHint')}</p>
        <textarea
          id={`${id}-reason`}
          rows={3}
          value={reason}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
          onChange={(event) => {
            setReason(event.target.value)
            setError(null)
          }}
          className={`${inputClass} resize-y border-line-strong`}
        />
      </div>
      {error && <ErrorMessage id={`${id}-error`} role="alert">{error}</ErrorMessage>}
      <div className="flex flex-wrap gap-gutter-sm">
        <button type="submit" disabled={busy} className={buttonClass('primary', 'sm')}>
          {busy ? t('actions.followUp.reopenSubmitting') : t('actions.followUp.reopenSubmit')}
        </button>
        <button type="button" disabled={busy} onClick={() => setState('closed')} className={buttonClass('secondary', 'sm')}>
          {t('actions.followUp.cancel')}
        </button>
      </div>
    </form>
  )
}

function Feedback({ issue }: { issue: PublicIssueDetail }) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const id = useId()
  const [sent, setSent] = useState(false)
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (issue.has_given_feedback || sent) {
    return <FormAlert tone="success">{sent ? t('actions.followUp.feedbackSent') : t('actions.followUp.feedbackGiven')}</FormAlert>
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!rating) {
      setError(t('actions.followUp.feedbackRequired'))
      document.getElementById(`${id}-1`)?.focus()
      return
    }
    setBusy(true)
    try {
      await giveFeedback(issue.id, rating, comment.trim())
      setSent(true)
    } catch (failure) {
      setError(actionError(failure, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
      <fieldset className="flex flex-col gap-gutter-sm" aria-describedby={error ? `${id}-error` : undefined}>
        <legend className="mb-gutter-sm text-label-lg text-ink">{t('actions.followUp.feedbackLegend')}</legend>
        <div className="flex flex-wrap items-center gap-gutter-md">
          <div className="flex gap-1">
            {RATINGS.map((value) => {
              const label = t(`actions.followUp.ratings.${value}`)
              return (
                <label key={value} className="cursor-pointer rounded-sm p-1 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-teal">
                  <input
                    id={`${id}-${value}`}
                    type="radio"
                    name={`${id}-rating`}
                    value={value}
                    checked={rating === value}
                    aria-label={t('actions.followUp.stars', { count: value, number: formatNumber(value, language), label })}
                    onChange={() => {
                      setRating(value)
                      setError(null)
                    }}
                    className="sr-only"
                  />
                  <Star
                    size={32}
                    aria-hidden="true"
                    className={value <= rating ? 'fill-marigold text-marigold' : 'text-line-strong'}
                  />
                </label>
              )
            })}
          </div>
          {rating > 0 && <span aria-hidden="true" className="text-label-lg text-ink">{t(`actions.followUp.ratings.${rating}`)}</span>}
        </div>
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-comment`} className="text-label-lg text-ink">
          {t('actions.followUp.feedbackComment')} <span className="font-normal text-muted">{t('form.optional')}</span>
        </label>
        <textarea id={`${id}-comment`} rows={3} value={comment} onChange={(event) => setComment(event.target.value)} className={`${inputClass} resize-y border-line-strong`} />
      </div>
      {error && <ErrorMessage id={`${id}-error`} role="alert">{error}</ErrorMessage>}
      <button type="submit" disabled={busy} className={`self-start ${buttonClass('primary', 'sm')}`}>
        {busy ? t('actions.followUp.feedbackSubmitting') : t('actions.followUp.feedbackSubmit')}
      </button>
    </form>
  )
}
