import type { TFunction } from 'i18next'
import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'

import { AuthShell } from '../components/auth/AuthShell'
import { FormAlert } from '../components/forms/FormAlert'
import { PasswordField } from '../components/forms/PasswordField'
import { SubmitButton } from '../components/forms/SubmitButton'
import { buttonClass } from '../components/ui/buttonStyles'
import { ApiError } from '../lib/api'
import { confirmPasswordReset } from '../lib/auth'
import { errorsFromRequest, FORM_ERROR_KEY, type FieldErrors } from '../lib/formErrors'
import { focusFirstError } from '../lib/focusFirstError'
import { useSession } from '../lib/session'
import { MIN_PASSWORD_LENGTH } from '../lib/validation'

const FIELD_ORDER = ['new_password', 'confirm_new_password'] as const

type Outcome = 'form' | 'changed' | 'invalid'

/** Check the new password before sending it. Returns one message per invalid field. */
function validate(password: string, confirm: string, t: TFunction): FieldErrors {
  const errors: FieldErrors = {}

  if (!password) errors.new_password = t('auth.errors.passwordRequired')
  else if (password.length < MIN_PASSWORD_LENGTH) errors.new_password = t('auth.errors.passwordTooShort')
  else if (/^\d+$/.test(password)) errors.new_password = t('auth.errors.passwordNumeric')

  if (!confirm) errors.confirm_new_password = t('auth.errors.confirmRequired')
  else if (confirm !== password) errors.confirm_new_password = t('auth.errors.passwordMismatch')

  return errors
}

/** True when the backend rejected the link itself rather than the password. */
function isInvalidLink(error: unknown): boolean {
  if (!(error instanceof ApiError) || error.status !== 400) return false
  // Serializer validation sends `detail` as a list of messages.
  const detail = (error.data as { detail?: unknown } | null)?.detail
  const messages = Array.isArray(detail) ? detail : [detail]
  return messages.some((message) => typeof message === 'string' && /password reset link/i.test(message))
}

/** Shown in place of the form when the link cannot be used: asks for a new one. */
function NewLinkPrompt({ title, description }: { title: string; description: string }) {
  const { t } = useTranslation()

  return (
    <AuthShell title={title} description={description}>
      <p role="status" className="sr-only">
        {title}
      </p>
      <Link to="/forgot-password" className={`${buttonClass()} w-full`}>
        {t('auth.reset.newLink')}
      </Link>
    </AuthShell>
  )
}

/**
 * Opened from the link in the password reset email
 * (`/reset-password?uid=…&token=…`): choose a new password. The backend then
 * logs the account out everywhere, so the user logs in again.
 */
export function ResetPasswordPage() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const uid = searchParams.get('uid')?.trim() ?? ''
  const token = searchParams.get('token')?.trim() ?? ''
  const { user, signOut } = useSession()
  const formRef = useRef<HTMLFormElement>(null)
  const alertRef = useRef<HTMLDivElement>(null)
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<Outcome>('form')

  if (!uid || !token) {
    return <NewLinkPrompt title={t('auth.reset.missingTitle')} description={t('auth.reset.missingDescription')} />
  }

  if (outcome === 'invalid') {
    return <NewLinkPrompt title={t('auth.reset.invalidTitle')} description={t('auth.reset.invalidDescription')} />
  }

  if (outcome === 'changed') {
    return (
      <AuthShell title={t('auth.reset.successTitle')} description={t('auth.reset.successDescription')}>
        <p role="status" className="sr-only">
          {t('auth.reset.successTitle')}
        </p>
        <Link to="/login" className={`${buttonClass()} w-full`}>
          {t('auth.login.submit')}
        </Link>
      </AuthShell>
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const found = validate(password, confirm, t)
    setErrors(found)
    if (focusFirstError(formRef.current, found, FIELD_ORDER)) {
      return
    }

    setBusy(true)
    try {
      await confirmPasswordReset({ uid, token, new_password: password, confirm_new_password: confirm })
      // The backend has ended every session, including this one.
      if (user) await signOut().catch(() => {})
      setOutcome('changed')
    } catch (error) {
      if (isInvalidLink(error)) {
        setOutcome('invalid')
        return
      }
      const serverErrors = errorsFromRequest(error, t)
      setErrors(serverErrors)
      if (!focusFirstError(formRef.current, serverErrors, FIELD_ORDER)) {
        // Wait for the alert to render before moving focus to it.
        setTimeout(() => alertRef.current?.focus())
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell title={t('auth.reset.title')} description={t('auth.reset.description')}>
      {errors[FORM_ERROR_KEY] && <FormAlert tone="error" ref={alertRef}>{errors[FORM_ERROR_KEY]}</FormAlert>}

      <form ref={formRef} noValidate onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" aria-label={t('auth.reset.title')}>
        <PasswordField
          label={t('auth.fields.newPassword')}
          name="new_password"
          autoComplete="new-password"
          hint={t('auth.hints.password')}
          value={password}
          error={errors.new_password || undefined}
          onChange={(event) => {
            setPassword(event.target.value)
            setErrors((current) => ({ ...current, new_password: '' }))
          }}
        />
        <PasswordField
          label={t('auth.fields.confirmNewPassword')}
          name="confirm_new_password"
          autoComplete="new-password"
          value={confirm}
          error={errors.confirm_new_password || undefined}
          onChange={(event) => {
            setConfirm(event.target.value)
            setErrors((current) => ({ ...current, confirm_new_password: '' }))
          }}
        />
        <SubmitButton busy={busy} busyLabel={t('auth.reset.submitting')}>{t('auth.reset.submit')}</SubmitButton>
      </form>
    </AuthShell>
  )
}
