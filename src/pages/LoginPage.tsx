import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation } from 'react-router'

import { AuthShell } from '../components/auth/AuthShell'
import { ResendVerification } from '../components/auth/ResendVerification'
import { FormAlert } from '../components/forms/FormAlert'
import { PasswordField } from '../components/forms/PasswordField'
import { SubmitButton } from '../components/forms/SubmitButton'
import { TextField } from '../components/forms/TextField'
import { ApiError } from '../lib/api'
import { login } from '../lib/auth'
import { errorsFromRequest, FORM_ERROR_KEY, type FieldErrors } from '../lib/formErrors'
import { focusFirstError } from '../lib/focusFirstError'
import { useSession } from '../lib/session'
import { isStaff } from '../lib/staff'
import { EMAIL_PATTERN } from '../lib/validation'
import { textLinkClass } from '../components/ui/buttonStyles'

const FIELD_ORDER = ['login', 'password'] as const

function isUnverifiedError(error: unknown): boolean {
  return error instanceof ApiError
    && error.status === 403
    && Boolean((error.data as { email_verification_required?: boolean } | undefined)?.email_verification_required)
}

/** Where to go after logging in: the page that sent the user here, or null for the default. */
function useReturnPath(): string | null {
  const state = useLocation().state as { from?: unknown } | null
  const from = state?.from

  // Only follow paths within this site.
  return typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') ? from : null
}

/** Log in with an email address or username and password. */
export function LoginPage() {
  const { t, i18n } = useTranslation()
  const { user, signIn } = useSession()
  const returnPath = useReturnPath()
  const formRef = useRef<HTMLFormElement>(null)
  const alertRef = useRef<HTMLDivElement>(null)
  const [values, setValues] = useState({ login: '', password: '' })
  const [errors, setErrors] = useState<FieldErrors>({})
  const [busy, setBusy] = useState(false)
  const [unverified, setUnverified] = useState(false)

  if (user) {
    // Staff start in their workspace; residents on the home page.
    return <Navigate to={returnPath ?? (isStaff(user) ? '/staff' : '/')} replace />
  }

  function update(field: keyof typeof values, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: '' }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setUnverified(false)

    const found: FieldErrors = {}
    if (!values.login.trim()) found.login = t('auth.errors.loginRequired')
    if (!values.password) found.password = t('auth.errors.passwordRequired')

    setErrors(found)
    if (focusFirstError(formRef.current, found, FIELD_ORDER)) {
      return
    }

    setBusy(true)

    try {
      const loggedIn = await login(values.login.trim(), values.password)
      if (loggedIn.preferred_language !== i18n.language) {
        void i18n.changeLanguage(loggedIn.preferred_language)
      }
      signIn(loggedIn)
    } catch (error) {
      if (isUnverifiedError(error)) {
        setUnverified(true)
      } else {
        setErrors(errorsFromRequest(error, t))
        setValues((current) => ({ ...current, password: '' }))
        // Wait for the alert to render before moving focus to it.
        setTimeout(() => alertRef.current?.focus())
      }
    } finally {
      setBusy(false)
    }
  }

  const loginEmail = EMAIL_PATTERN.test(values.login.trim()) ? values.login.trim() : undefined

  return (
    <AuthShell title={t('auth.login.title')} description={t('auth.login.description')}>
      {unverified && (
        <FormAlert tone="error">
          <p>{t('auth.errors.unverified')}</p>
          <ResendVerification email={loginEmail} />
        </FormAlert>
      )}
      {errors[FORM_ERROR_KEY] && <FormAlert tone="error" ref={alertRef}>{errors[FORM_ERROR_KEY]}</FormAlert>}

      <form ref={formRef} noValidate onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" aria-label={t('auth.login.title')}>
        <TextField
          label={t('auth.fields.login')}
          name="login"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={values.login}
          error={errors.login || undefined}
          onChange={(event) => update('login', event.target.value)}
        />
        <PasswordField
          label={t('auth.fields.password')}
          name="password"
          autoComplete="current-password"
          value={values.password}
          error={errors.password || undefined}
          onChange={(event) => update('password', event.target.value)}
        />
        <Link to="/forgot-password" className={`self-end text-label-sm ${textLinkClass}`}>
          {t('auth.login.forgot')}
        </Link>
        <SubmitButton busy={busy} busyLabel={t('auth.login.submitting')}>{t('auth.login.submit')}</SubmitButton>
      </form>

      <p className="text-body-md text-muted">
        {t('auth.login.noAccount')}{' '}
        <Link to="/register" className={textLinkClass}>{t('auth.login.registerLink')}</Link>
      </p>
    </AuthShell>
  )
}
