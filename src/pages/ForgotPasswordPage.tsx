import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { AuthShell } from '../components/auth/AuthShell'
import { FormAlert } from '../components/forms/FormAlert'
import { SubmitButton } from '../components/forms/SubmitButton'
import { TextField } from '../components/forms/TextField'
import { buttonClass, textLinkClass } from '../components/ui/buttonStyles'
import { requestPasswordReset } from '../lib/auth'
import { errorsFromRequest, FORM_ERROR_KEY, type FieldErrors } from '../lib/formErrors'
import { focusFirstError } from '../lib/focusFirstError'
import { EMAIL_PATTERN } from '../lib/validation'

const FIELD_ORDER = ['email'] as const

/**
 * Ask for a password reset link. The answer is the same whether or not an
 * account uses the address, so the page never reveals who has an account.
 */
export function ForgotPasswordPage() {
  const { t } = useTranslation()
  const formRef = useRef<HTMLFormElement>(null)
  const alertRef = useRef<HTMLDivElement>(null)
  const [email, setEmail] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const address = email.trim()
    const found: FieldErrors = {}
    if (!address) found.email = t('auth.errors.emailRequired')
    else if (!EMAIL_PATTERN.test(address)) found.email = t('auth.errors.emailInvalid')

    setErrors(found)
    if (focusFirstError(formRef.current, found, FIELD_ORDER)) {
      return
    }

    setBusy(true)
    try {
      await requestPasswordReset(address)
      setSentTo(address)
    } catch (error) {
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

  if (sentTo) {
    return (
      <AuthShell title={t('auth.forgot.sentTitle')} description={t('auth.forgot.sentDescription', { email: sentTo })}>
        <p role="status" className="sr-only">
          {t('auth.forgot.sentTitle')}
        </p>
        <p className="text-body-md text-muted">
          {t('auth.forgot.noEmail')}{' '}
          <button type="button" onClick={() => setSentTo(null)} className={textLinkClass}>
            {t('auth.forgot.sendAgain')}
          </button>
        </p>
        <Link to="/login" className={`${buttonClass()} w-full`}>
          {t('auth.register.goToLogin')}
        </Link>
      </AuthShell>
    )
  }

  return (
    <AuthShell title={t('auth.forgot.title')} description={t('auth.forgot.description')}>
      {errors[FORM_ERROR_KEY] && <FormAlert tone="error" ref={alertRef}>{errors[FORM_ERROR_KEY]}</FormAlert>}

      <form ref={formRef} noValidate onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" aria-label={t('auth.forgot.title')}>
        <TextField
          label={t('auth.fields.email')}
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          value={email}
          error={errors.email || undefined}
          onChange={(event) => {
            setEmail(event.target.value)
            setErrors((current) => ({ ...current, email: '' }))
          }}
        />
        <SubmitButton busy={busy} busyLabel={t('auth.forgot.submitting')}>{t('auth.forgot.submit')}</SubmitButton>
      </form>

      <p className="text-body-md text-muted">
        {t('auth.forgot.remembered')}{' '}
        <Link to="/login" className={textLinkClass}>{t('auth.forgot.loginLink')}</Link>
      </p>
    </AuthShell>
  )
}
