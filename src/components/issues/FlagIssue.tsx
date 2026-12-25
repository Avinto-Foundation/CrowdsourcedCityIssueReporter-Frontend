import { Flag } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { flagIssue } from '../../lib/interactions'
import { FLAG_REASONS, type FlagReason, type PublicIssueDetail } from '../../lib/types'
import { ErrorMessage } from '../forms/ErrorMessage'
import { FormAlert } from '../forms/FormAlert'
import { inputClass } from '../forms/TextField'
import { buttonClass } from '../ui/buttonStyles'
import { actionError, useCanInteract } from './interactionUtils'

/**
 * A quiet link for residents to ask administrators to review a report, which
 * opens a short form. Not shown on the resident's own report.
 */
export function FlagIssue({ issue }: { issue: PublicIssueDetail }) {
  const { t } = useTranslation()
  const canInteract = useCanInteract()
  const id = useId()
  const [state, setState] = useState<'closed' | 'open' | 'sent'>(issue.has_flagged ? 'sent' : 'closed')
  const [reason, setReason] = useState<FlagReason | ''>('')
  const [details, setDetails] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!canInteract || issue.is_reporter || issue.is_hidden) return null

  if (state === 'sent') {
    return <FormAlert tone="success">{issue.has_flagged ? t('actions.flag.already') : t('actions.flag.sent')}</FormAlert>
  }

  if (state === 'closed') {
    return (
      <button
        type="button"
        aria-expanded="false"
        onClick={() => setState('open')}
        className="inline-flex items-center gap-1.5 self-start text-label-sm font-semibold text-muted underline decoration-line-strong underline-offset-4 transition-colors duration-150 hover:text-wine"
      >
        <Flag size={16} aria-hidden="true" />
        {t('actions.flag.open')}
      </button>
    )
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!reason) {
      setError(t('actions.flag.required'))
      document.getElementById(`${id}-${FLAG_REASONS[0]}`)?.focus()
      return
    }
    setBusy(true)
    try {
      await flagIssue(issue.id, reason, details.trim())
      setState('sent')
    } catch (failure) {
      setError(actionError(failure, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} aria-labelledby={`${id}-heading`} className="flex flex-col gap-gutter-md rounded-lg border border-line bg-surface p-gutter-md sm:p-gutter-lg">
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-heading`} className="text-title-md text-ink">{t('actions.flag.heading')}</h2>
        <p className="text-body-sm text-muted">{t('actions.flag.description')}</p>
      </div>
      <fieldset className="flex flex-col gap-gutter-xs" aria-describedby={error ? `${id}-error` : undefined}>
        <legend className="sr-only">{t('actions.flag.heading')}</legend>
        {FLAG_REASONS.map((value) => (
          <label key={value} className="flex min-h-10 cursor-pointer items-center gap-gutter-sm text-body-md text-ink">
            <input
              id={`${id}-${value}`}
              type="radio"
              name="reason"
              value={value}
              checked={reason === value}
              onChange={() => {
                setReason(value)
                setError(null)
              }}
              className="accent-teal"
            />
            {t(`actions.flag.reasons.${value}`)}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-details`} className="text-label-lg text-ink">
          {t('actions.flag.details')} <span className="font-normal text-muted">{t('form.optional')}</span>
        </label>
        <textarea id={`${id}-details`} rows={3} value={details} onChange={(event) => setDetails(event.target.value)} className={`${inputClass} resize-y border-line-strong`} />
      </div>
      {error && <ErrorMessage id={`${id}-error`} role="alert">{error}</ErrorMessage>}
      <div className="flex flex-wrap gap-gutter-sm">
        <button type="submit" disabled={busy} className={buttonClass('primary', 'sm')}>
          {busy ? t('actions.flag.submitting') : t('actions.flag.submit')}
        </button>
        <button type="button" disabled={busy} onClick={() => setState('closed')} className={buttonClass('secondary', 'sm')}>
          {t('actions.flag.cancel')}
        </button>
      </div>
    </form>
  )
}
