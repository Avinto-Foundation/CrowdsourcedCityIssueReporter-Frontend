import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { formatDate, formatNumber } from '../../lib/dates'
import { usePreferences } from '../../lib/preferences'
import { useSession } from '../../lib/session'
import {
  assignIssue,
  closableFrom,
  getPendingReopenRequest,
  isAdmin,
  ISSUE_PRIORITIES,
  listAssignableStaff,
  reviewReopenRequest,
  updateAdminStatus,
  updatePriority,
  type IssueHistory,
  type StaffIssue,
} from '../../lib/staff'
import type { IssuePriority } from '../../lib/types'
import { useAsync } from '../../lib/useAsync'
import { ErrorMessage } from '../forms/ErrorMessage'
import { SelectField } from '../forms/SelectField'
import { inputClass } from '../forms/TextField'
import { actionError } from '../issues/interactionUtils'
import { buttonClass } from '../ui/buttonStyles'

const FINISHED = ['Resolved', 'Closed']

/**
 * An admin's steps for a report: start the review, assign it, change its
 * priority, decide on a request to reopen it, and close it once the
 * reporter can no longer ask to reopen it. Calls `onDone` after a change.
 */
export function AdminActions({ issue, history, version, onDone }: {
  issue: StaffIssue
  /** Null while the history loads. */
  history: IssueHistory | null
  version: number
  onDone: () => void
}) {
  const { t } = useTranslation()
  const { user } = useSession()
  const admin = isAdmin(user)
  const finished = FINISHED.includes(issue.status)
  const reopen = useAsync(
    (signal) => (admin && issue.status === 'Resolved' ? getPendingReopenRequest(issue.id, signal) : Promise.resolve(null)),
    [admin, issue.id, issue.status, version],
  )

  if (!admin || issue.status === 'Closed') return null

  return (
    <section aria-labelledby="admin-actions" className="flex flex-col gap-gutter-md">
      <h2 id="admin-actions" className="text-title-lg text-teal">{t('staff.admin.heading')}</h2>
      {issue.status === 'Submitted' && <ReviewStep issue={issue} onDone={onDone} />}
      {issue.status === 'Resolved' && reopen.status === 'error' && <ErrorMessage size="md">{t('staff.admin.reopenError')}</ErrorMessage>}
      {issue.status === 'Resolved' && reopen.status === 'success' && reopen.data && (
        <ReopenStep requestId={reopen.data.id} reason={reopen.data.reason} requestedAt={reopen.data.created_at} onDone={onDone} />
      )}
      {issue.status === 'Resolved' && reopen.status === 'success' && !reopen.data && (
        <CloseStep issue={issue} history={history} onDone={onDone} />
      )}
      {!finished && <AssignStep issue={issue} version={version} onDone={onDone} />}
      {!finished && <PriorityStep issue={issue} onDone={onDone} />}
    </section>
  )
}

/** Runs a step, showing what went wrong if the backend refuses it. */
function useStep(onDone: () => void) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await action()
      onDone()
    } catch (failure) {
      setError(actionError(failure, t))
    } finally {
      setBusy(false)
    }
  }

  return { busy, error, run }
}

function StepCard({ title, description, error, onSubmit, children }: {
  title: string
  description?: ReactNode
  error: string | null
  onSubmit?: () => void
  children: ReactNode
}) {
  const id = useId()
  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onSubmit?.()
  }
  return (
    <form noValidate onSubmit={handleSubmit} aria-labelledby={id} className="flex flex-col gap-gutter-md rounded-lg border border-line bg-surface p-gutter-md sm:p-gutter-lg">
      <div className="flex flex-col gap-1">
        <h3 id={id} className="text-title-md text-ink">{title}</h3>
        {description && <div className="text-body-sm text-pretty text-muted">{description}</div>}
      </div>
      {children}
      {error && <ErrorMessage role="alert" size="md">{error}</ErrorMessage>}
    </form>
  )
}

function Remarks({ value, onChange, label }: { value: string; onChange: (value: string) => void; label?: string }) {
  const { t } = useTranslation()
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-label-lg text-ink">
        {label ?? t('staff.work.remarks')} <span className="font-normal text-muted">{t('form.optional')}</span>
      </label>
      <textarea id={id} rows={2} value={value} onChange={(event) => onChange(event.target.value)} className={`${inputClass} resize-y`} />
    </div>
  )
}

function ReviewStep({ issue, onDone }: { issue: StaffIssue; onDone: () => void }) {
  const { t } = useTranslation()
  const [remarks, setRemarks] = useState('')
  const step = useStep(onDone)
  return (
    <StepCard title={t('staff.admin.reviewHeading')} description={t('staff.admin.reviewDescription')} error={step.error} onSubmit={() => step.run(() => updateAdminStatus(issue.id, 'Under Review', remarks.trim()))}>
      <Remarks value={remarks} onChange={setRemarks} />
      <button type="submit" disabled={step.busy} className={`self-start ${buttonClass('primary')}`}>
        {step.busy ? t('staff.work.saving') : t('staff.admin.review')}
      </button>
    </StepCard>
  )
}

function AssignStep({ issue, version, onDone }: { issue: StaffIssue; version: number; onDone: () => void }) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const staff = useAsync((signal) => listAssignableStaff(issue.id, signal), [issue.id, version])
  const [choice, setChoice] = useState<string>(issue.assigned_to ? String(issue.assigned_to) : '')
  const step = useStep(onDone)
  const reassigning = issue.assigned_to !== null
  const unchanged = !choice || Number(choice) === issue.assigned_to

  return (
    <StepCard
      title={reassigning ? t('staff.admin.reassignHeading') : t('staff.admin.assignHeading')}
      description={reassigning ? t('staff.admin.reassignDescription') : t('staff.admin.assignDescription')}
      error={step.error}
      onSubmit={() => step.run(() => assignIssue(issue.id, Number(choice)))}
    >
      {staff.status === 'loading' && <p className="text-body-md text-muted">{t('home.finder.loading')}</p>}
      {staff.status === 'error' && <ErrorMessage size="md">{t('staff.admin.staffError')}</ErrorMessage>}
      {staff.status === 'success' && staff.data.length === 0 && <p className="text-body-md text-muted">{t('staff.admin.noStaff')}</p>}
      {staff.status === 'success' && staff.data.length > 0 && (
        <>
          <SelectField label={t('staff.admin.staffMember')} name="assigned_to" value={choice} onChange={(event) => setChoice(event.target.value)} hint={t('staff.admin.staffHint')}>
            {!reassigning && <option value="">{t('staff.admin.chooseStaff')}</option>}
            {staff.data.map((member) => (
              <option key={member.id} value={member.id}>
                {t('staff.admin.staffOption', {
                  name: member.full_name,
                  count: member.open_issue_count,
                  number: formatNumber(member.open_issue_count, language),
                })}
              </option>
            ))}
          </SelectField>
          <button type="submit" disabled={step.busy || unchanged} className={`self-start ${buttonClass('primary')}`}>
            {step.busy ? t('staff.work.saving') : reassigning ? t('staff.admin.reassign') : t('staff.admin.assign')}
          </button>
        </>
      )}
    </StepCard>
  )
}

function PriorityStep({ issue, onDone }: { issue: StaffIssue; onDone: () => void }) {
  const { t } = useTranslation()
  const [priority, setPriority] = useState<IssuePriority>(issue.priority)
  const [remarks, setRemarks] = useState('')
  const step = useStep(() => {
    setRemarks('')
    onDone()
  })

  return (
    <StepCard title={t('staff.admin.priorityHeading')} error={step.error} onSubmit={() => step.run(() => updatePriority(issue.id, priority, remarks.trim()))}>
      <SelectField label={t('staff.priority')} name="priority" value={priority} onChange={(event) => setPriority(event.target.value as IssuePriority)}>
        {ISSUE_PRIORITIES.map((value) => (
          <option key={value} value={value}>{t(`staff.priorities.${value}`)}</option>
        ))}
      </SelectField>
      <Remarks value={remarks} onChange={setRemarks} />
      <button type="submit" disabled={step.busy || priority === issue.priority} className={`self-start ${buttonClass('secondary')}`}>
        {step.busy ? t('staff.work.saving') : t('staff.admin.changePriority')}
      </button>
    </StepCard>
  )
}

function ReopenStep({ requestId, reason, requestedAt, onDone }: { requestId: number; reason: string; requestedAt: string; onDone: () => void }) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const [remarks, setRemarks] = useState('')
  const step = useStep(onDone)

  return (
    <StepCard
      title={t('staff.admin.reopenHeading')}
      description={t('staff.admin.reopenDescription', { date: formatDate(requestedAt, { calendar, language }) })}
      error={step.error}
    >
      <blockquote className="rounded-sm border-l-4 border-marigold bg-marigold-tint px-gutter-md py-3 text-body-md whitespace-pre-line text-pretty text-ink">
        {reason}
      </blockquote>
      <Remarks value={remarks} onChange={setRemarks} label={t('staff.admin.reopenRemarks')} />
      <div className="flex flex-wrap gap-gutter-sm">
        <button type="button" disabled={step.busy} onClick={() => step.run(() => reviewReopenRequest(requestId, 'Approved', remarks.trim()))} className={buttonClass('primary')}>
          {t('staff.admin.approve')}
        </button>
        <button type="button" disabled={step.busy} onClick={() => step.run(() => reviewReopenRequest(requestId, 'Rejected', remarks.trim()))} className={buttonClass('secondary')}>
          {t('staff.admin.reject')}
        </button>
      </div>
    </StepCard>
  )
}

function CloseStep({ issue, history, onDone }: { issue: StaffIssue; history: IssueHistory | null; onDone: () => void }) {
  const { t } = useTranslation()
  const { language, calendar } = usePreferences()
  const [remarks, setRemarks] = useState('')
  const step = useStep(onDone)
  // Checked when the step is shown; the page reloads after every change.
  const [now] = useState(() => Date.now())
  const from = history ? closableFrom(history) : null
  // A report never marked resolved through the workflow has no window to wait for.
  const waiting = from !== null && from.getTime() > now

  return (
    <StepCard
      title={t('staff.admin.closeHeading')}
      description={waiting
        ? t('staff.admin.closeWaiting', { date: formatDate(from.toISOString(), { calendar, language, withTime: true }) })
        : t('staff.admin.closeDescription')}
      error={step.error}
      onSubmit={() => step.run(() => updateAdminStatus(issue.id, 'Closed', remarks.trim()))}
    >
      {!waiting && <Remarks value={remarks} onChange={setRemarks} />}
      <button type="submit" disabled={step.busy || waiting || history === null} className={`self-start ${buttonClass('primary')}`}>
        {step.busy ? t('staff.work.saving') : t('staff.admin.close')}
      </button>
    </StepCard>
  )
}
