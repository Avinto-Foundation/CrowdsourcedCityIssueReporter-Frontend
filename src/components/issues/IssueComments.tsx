import { LoaderCircle } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { formatDate, formatNumber } from '../../lib/dates'
import { addComment, deleteComment, editComment, listComments } from '../../lib/interactions'
import { usePreferences } from '../../lib/preferences'
import { useSession } from '../../lib/session'
import type { IssueComment } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { ErrorMessage } from '../forms/ErrorMessage'
import { inputClass } from '../forms/TextField'
import { buttonClass } from '../ui/buttonStyles'
import { SignInLink } from './IssueActions'
import { actionError, useCanInteract } from './interactionUtils'

/** Edits made within a minute of posting are not marked as edited. */
const EDITED_AFTER_MS = 60_000

const smallButton = 'min-h-9 rounded-sm px-2 text-label-sm font-semibold transition-colors duration-150 disabled:cursor-wait disabled:opacity-75'

/** A labelled comment box with its message below, used to add and to edit. */
function CommentForm({ label, hint, initial, submitLabel, busyLabel, onSubmit, onCancel }: {
  label: string
  hint?: string
  initial: string
  submitLabel: string
  busyLabel: string
  onSubmit: (content: string) => Promise<string | null>
  onCancel?: () => void
}) {
  const { t } = useTranslation()
  const id = useId()
  const [content, setContent] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!content.trim()) {
      setError(t('actions.comments.required'))
      return
    }
    setBusy(true)
    const failure = await onSubmit(content.trim())
    setBusy(false)
    setError(failure)
    if (!failure && !onCancel) setContent('')
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label-lg text-ink">{label}</label>
      <textarea
        id={id}
        rows={3}
        value={content}
        // Editing starts in the box, so keyboard users can type straight away.
        autoFocus={Boolean(onCancel)}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-message`}
        onChange={(event) => {
          setContent(event.target.value)
          setError(null)
        }}
        className={`${inputClass} resize-y ${error ? 'border-wine' : 'border-line-strong'}`}
      />
      {error ? <ErrorMessage id={`${id}-message`}>{error}</ErrorMessage> : hint && <p id={`${id}-message`} className="text-label-sm text-muted">{hint}</p>}
      <div className="mt-1 flex flex-wrap gap-gutter-sm">
        <button type="submit" disabled={busy} className={buttonClass('primary', 'sm')}>
          {busy && <LoaderCircle size={16} aria-hidden="true" className="animate-spin motion-reduce:animate-none" />}
          {busy ? busyLabel : submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} disabled={busy} className={buttonClass('secondary', 'sm')}>
            {t('actions.comments.cancel')}
          </button>
        )}
      </div>
    </form>
  )
}

/** One comment. The author's own comments can be edited and deleted. */
function CommentItem({ comment, mine, onChange, onDelete }: {
  comment: IssueComment
  mine: boolean
  onChange: (comment: IssueComment) => void
  onDelete: (id: number) => void
}) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const [mode, setMode] = useState<'view' | 'edit' | 'confirm' | 'deleting'>('view')
  const [error, setError] = useState<string | null>(null)
  const edited = new Date(comment.updated_at).getTime() - new Date(comment.created_at).getTime() > EDITED_AFTER_MS

  async function remove() {
    setMode('deleting')
    setError(null)
    try {
      await deleteComment(comment.id)
      onDelete(comment.id)
    } catch (failure) {
      setError(actionError(failure, t))
      setMode('confirm')
    }
  }

  return (
    <li className="flex flex-col gap-gutter-xs border-b border-line py-gutter-md last:border-b-0">
      <p className="flex flex-wrap items-baseline gap-x-gutter-sm text-label-sm">
        <span className={`font-semibold ${mine ? 'text-teal' : 'text-ink'}`}>{mine ? t('actions.comments.you') : t('actions.comments.resident')}</span>
        <time dateTime={comment.created_at} className="text-muted tabular-nums">{formatDate(comment.created_at, { calendar, language, withTime: true })}</time>
        {edited && <span className="text-muted">· {t('actions.comments.edited')}</span>}
      </p>

      {mode === 'edit' ? (
        <CommentForm
          label={t('actions.comments.editLabel')}
          initial={comment.content}
          submitLabel={t('actions.comments.save')}
          busyLabel={t('actions.comments.saving')}
          onCancel={() => setMode('view')}
          onSubmit={async (content) => {
            try {
              onChange(await editComment(comment.id, content))
              setMode('view')
              return null
            } catch (failure) {
              return actionError(failure, t)
            }
          }}
        />
      ) : (
        <p className="text-body-md whitespace-pre-line text-pretty text-body">{comment.content}</p>
      )}

      {mine && mode === 'view' && (
        <div className="flex gap-gutter-xs">
          <button type="button" onClick={() => setMode('edit')} className={`${smallButton} text-teal hover:bg-teal-tint`}>{t('actions.comments.edit')}</button>
          <button type="button" onClick={() => setMode('confirm')} className={`${smallButton} text-wine hover:bg-wine-tint`}>{t('actions.comments.delete')}</button>
        </div>
      )}
      {mine && (mode === 'confirm' || mode === 'deleting') && (
        <div role="group" aria-label={t('actions.comments.deleteConfirm')} className="flex flex-wrap items-center gap-gutter-sm">
          <span className="text-label-sm text-ink">{t('actions.comments.deleteConfirm')}</span>
          <button type="button" autoFocus onClick={remove} disabled={mode === 'deleting'} className={`${smallButton} bg-wine text-white hover:bg-wine/90`}>
            {mode === 'deleting' ? t('actions.comments.deleting') : t('actions.comments.deleteYes')}
          </button>
          <button type="button" onClick={() => setMode('view')} disabled={mode === 'deleting'} className={`${smallButton} text-ink hover:bg-subtle`}>
            {t('actions.comments.cancel')}
          </button>
        </div>
      )}
      {error && <ErrorMessage role="alert">{error}</ErrorMessage>}
    </li>
  )
}

/** The public conversation on a report. Residents can add to it. */
export function IssueComments({ issueId, hidden = false }: { issueId: number; hidden?: boolean }) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const { user } = useSession()
  const canInteract = useCanInteract()
  const loaded = useAsync((signal) => listComments(issueId, signal), [issueId])
  // Changes made on this page, applied over the loaded list.
  const [added, setAdded] = useState<IssueComment[]>([])
  const [changed, setChanged] = useState<Record<number, IssueComment>>({})
  const [deleted, setDeleted] = useState<number[]>([])

  const comments = loaded.status === 'success'
    ? [...loaded.data, ...added].filter((comment) => !deleted.includes(comment.id)).map((comment) => changed[comment.id] ?? comment)
    : []

  return (
    <section aria-labelledby="comments-heading" className="flex flex-col gap-gutter-md">
      <h2 id="comments-heading" className="text-title-lg text-teal">
        {t('actions.comments.heading')}
        {loaded.status === 'success' && comments.length > 0 && (
          <span className="ml-gutter-sm text-label-lg font-normal text-muted">
            {t('actions.comments.count', { count: comments.length, number: formatNumber(comments.length, language) })}
          </span>
        )}
      </h2>

      {loaded.status === 'loading' && <div className="h-24 animate-pulse rounded-sm bg-subtle motion-reduce:animate-none" />}
      {loaded.status === 'error' && <ErrorMessage size="md">{t('actions.comments.error')}</ErrorMessage>}
      {loaded.status === 'success' && comments.length === 0 && <p className="text-body-md text-muted">{t('actions.comments.empty')}</p>}
      {comments.length > 0 && (
        <ol className="flex flex-col">
          {comments.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              mine={comment.user === user?.id}
              onChange={(updated) => setChanged((current) => ({ ...current, [updated.id]: updated }))}
              onDelete={(id) => setDeleted((current) => [...current, id])}
            />
          ))}
        </ol>
      )}

      {/* A hidden report accepts no new comments. */}
      {canInteract && !hidden && loaded.status === 'success' && (
        <CommentForm
          label={t('actions.comments.add')}
          hint={t('actions.comments.addHint')}
          initial=""
          submitLabel={t('actions.comments.post')}
          busyLabel={t('actions.comments.posting')}
          onSubmit={async (content) => {
            try {
              const comment = await addComment(issueId, content)
              setAdded((current) => [...current, comment])
              return null
            } catch (failure) {
              return actionError(failure, t)
            }
          }}
        />
      )}
      {!user && (
        <p className="text-body-sm text-muted">
          {t('actions.comments.signIn')} <SignInLink>{t('actions.signInLink')}</SignInLink>
        </p>
      )}
    </section>
  )
}
