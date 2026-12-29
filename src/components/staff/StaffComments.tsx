import { LoaderCircle } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { ErrorMessage } from '../forms/ErrorMessage'
import { inputClass } from '../forms/TextField'
import { buttonClass } from '../ui/buttonStyles'
import { formatDate, formatNumber } from '../../lib/dates'
import { errorsFromRequest, FORM_ERROR_KEY } from '../../lib/formErrors'
import { listComments } from '../../lib/interactions'
import { removeComment } from '../../lib/moderation'
import { usePreferences } from '../../lib/preferences'
import { useSession } from '../../lib/session'
import { isAdmin } from '../../lib/staff'
import type { IssueComment } from '../../lib/types'
import { useAsync, useKeptWhileLoading } from '../../lib/useAsync'

/**
 * A report's public comments, as staff see them. Admins can remove a
 * comment that breaks the rules; its author is told, with the reason.
 */
export function StaffComments({ issueId }: { issueId: number }) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const { user } = useSession()
  const admin = isAdmin(user)
  const [version, setVersion] = useState(0)
  const [message, setMessage] = useState('')
  const comments = useKeptWhileLoading(useAsync((signal) => listComments(issueId, signal), [issueId, version]))

  return (
    <section aria-labelledby="staff-comments" className="flex flex-col gap-gutter-md">
      <div className="flex flex-col gap-1">
        <h2 id="staff-comments" className="text-title-lg text-teal">
          {t('actions.comments.heading')}
          {comments.status === 'success' && comments.data.length > 0 && (
            <span className="text-title-md font-normal text-muted"> ({formatNumber(comments.data.length, language)})</span>
          )}
        </h2>
        {admin && <p className="text-label-sm text-muted">{t('moderation.comments.hint')}</p>}
      </div>
      <p role="status" className={message ? 'rounded-sm bg-leaf-tint px-gutter-md py-3 text-body-md text-leaf' : 'sr-only'}>{message}</p>
      {comments.status === 'loading' && <p className="text-body-md text-muted">{t('home.finder.loading')}</p>}
      {comments.status === 'error' && <ErrorMessage size="md">{t('actions.comments.error')}</ErrorMessage>}
      {comments.status === 'success' && comments.data.length === 0 && <p className="text-body-md text-muted">{t('actions.comments.empty')}</p>}
      {comments.status === 'success' && comments.data.length > 0 && (
        <ul className="flex flex-col divide-y divide-line rounded-lg border border-line bg-surface">
          {comments.data.map((comment) => (
            <StaffComment
              key={comment.id}
              comment={comment}
              canRemove={admin}
              onRemoved={() => {
                setMessage(t('moderation.comments.removed'))
                setVersion((value) => value + 1)
              }}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

function StaffComment({ comment, canRemove, onRemoved }: { comment: IssueComment; canRemove: boolean; onRemoved: () => void }) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const reasonId = useId()
  const [mode, setMode] = useState<'view' | 'confirm' | 'removing'>('view')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function remove() {
    setMode('removing')
    setError(null)
    try {
      await removeComment(comment.id, reason.trim())
      onRemoved()
    } catch (failure) {
      const found = errorsFromRequest(failure, t)
      setError(found[FORM_ERROR_KEY] ?? Object.values(found)[0])
      setMode('confirm')
    }
  }

  return (
    <li className="flex flex-col gap-gutter-sm px-gutter-md py-gutter-md">
      <div className="flex flex-wrap items-baseline justify-between gap-gutter-sm">
        <p className="text-label-sm text-muted">
          <span className="font-semibold text-ink">{t('actions.comments.resident')}</span>
          {' · '}
          <time dateTime={comment.created_at}>{formatDate(comment.created_at, { calendar, language, withTime: true })}</time>
        </p>
        {canRemove && mode === 'view' && (
          <button type="button" onClick={() => setMode('confirm')} className="min-h-9 rounded-sm px-2 text-label-sm font-semibold text-wine transition-colors duration-150 hover:bg-wine-tint">
            {t('moderation.comments.remove')}
          </button>
        )}
      </div>
      <p className="text-body-md whitespace-pre-line text-pretty text-body">{comment.content}</p>
      {mode !== 'view' && (
        <div className="flex flex-col gap-gutter-sm rounded-sm border border-wine/30 bg-wine-tint/40 p-gutter-md">
          <p className="text-label-lg text-ink">{t('moderation.comments.confirm')}</p>
          <label htmlFor={reasonId} className="text-label-sm text-ink">
            {t('moderation.comments.reason')} <span className="text-muted">{t('form.optional')}</span>
          </label>
          <input id={reasonId} value={reason} onChange={(event) => setReason(event.target.value)} className={`${inputClass} border-line-strong`} />
          <p className="text-label-sm text-muted">{t('moderation.comments.reasonHint')}</p>
          <div className="flex flex-wrap gap-gutter-sm">
            <button type="button" onClick={remove} disabled={mode === 'removing'} className={buttonClass('primary', 'sm')}>
              {mode === 'removing' && <LoaderCircle size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
              {t('moderation.comments.removeYes')}
            </button>
            <button type="button" onClick={() => { setMode('view'); setError(null) }} disabled={mode === 'removing'} className={buttonClass('secondary', 'sm')}>
              {t('actions.comments.cancel')}
            </button>
          </div>
          {error && <ErrorMessage>{error}</ErrorMessage>}
        </div>
      )}
    </li>
  )
}
