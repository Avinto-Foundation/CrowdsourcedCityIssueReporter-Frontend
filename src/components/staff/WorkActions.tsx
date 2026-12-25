import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { useSession } from '../../lib/session'
import { updateWorkStatus, uploadProgressPhoto, type StaffIssue } from '../../lib/staff'
import { ErrorMessage } from '../forms/ErrorMessage'
import { inputClass } from '../forms/TextField'
import { actionError } from '../issues/interactionUtils'
import { PhotoPicker, type ChosenPhoto } from '../report/PhotoPicker'
import { buttonClass } from '../ui/buttonStyles'

/**
 * The assigned staff member's next step: start work on an assigned report,
 * or mark it resolved with optional remarks and progress photos.
 * Calls `onDone` after a change so the page can reload.
 */
export function WorkActions({ issue, onDone }: { issue: StaffIssue; onDone: () => void }) {
  const { t } = useTranslation()
  const { user } = useSession()
  const id = useId()
  const [remarks, setRemarks] = useState('')
  const [photos, setPhotos] = useState<ChosenPhoto[]>([])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const assignedToMe = user?.role === 'Municipality Staff' && issue.assigned_to === user.id
  if (!assignedToMe || issue.is_hidden) return null
  if (issue.status !== 'Assigned' && issue.status !== 'In Progress') return null

  const resolving = issue.status === 'In Progress'

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError(null)
    try {
      // Photos first, so a resolved report always has the photos that were chosen.
      for (const photo of resolving ? photos : []) {
        await uploadProgressPhoto(issue.id, photo.blob, photo.name)
      }
      await updateWorkStatus(issue.id, resolving ? 'Resolved' : 'In Progress', remarks.trim())
      setRemarks('')
      setPhotos([])
      onDone()
    } catch (failure) {
      setError(actionError(failure, t))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} aria-labelledby={`${id}-heading`} className="flex flex-col gap-gutter-md rounded-lg border border-teal/30 bg-teal-tint p-gutter-md sm:p-gutter-lg">
      <div className="flex flex-col gap-1">
        <h2 id={`${id}-heading`} className="text-title-lg text-ink">{resolving ? t('staff.work.resolveHeading') : t('staff.work.startHeading')}</h2>
        <p className="text-body-sm text-muted">{resolving ? t('staff.work.resolveDescription') : t('staff.work.startDescription')}</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor={`${id}-remarks`} className="text-label-lg text-ink">
          {t('staff.work.remarks')} <span className="font-normal text-muted">{t('form.optional')}</span>
        </label>
        <textarea id={`${id}-remarks`} rows={3} value={remarks} onChange={(event) => setRemarks(event.target.value)} className={`${inputClass} resize-y border-line-strong bg-surface`} />
      </div>
      {resolving && (
        <div className="flex flex-col gap-1.5">
          <p className="text-label-lg text-ink">
            {t('staff.work.photos')} <span className="font-normal text-muted">{t('form.optional')}</span>
          </p>
          <PhotoPicker photos={photos} onChange={setPhotos} disabled={busy} />
        </div>
      )}
      {error && <ErrorMessage role="alert" size="md">{error}</ErrorMessage>}
      <button type="submit" disabled={busy} className={`self-start ${buttonClass('primary')}`}>
        {busy ? t('staff.work.saving') : resolving ? t('staff.work.resolve') : t('staff.work.start')}
      </button>
    </form>
  )
}
