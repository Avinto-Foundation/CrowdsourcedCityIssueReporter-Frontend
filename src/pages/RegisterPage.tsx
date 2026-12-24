import type { TFunction } from 'i18next'
import { MailCheck } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router'

import { AuthShell } from '../components/auth/AuthShell'
import { ResendVerification } from '../components/auth/ResendVerification'
import { FormAlert } from '../components/forms/FormAlert'
import { PasswordField } from '../components/forms/PasswordField'
import { SubmitButton } from '../components/forms/SubmitButton'
import { TextField } from '../components/forms/TextField'
import { LANGUAGES } from '../i18n'
import { register, type RegistrationData } from '../lib/auth'
import type { Language } from '../lib/dates'
import { errorsFromRequest, FORM_ERROR_KEY, type FieldErrors } from '../lib/formErrors'
import { focusFirstError } from '../lib/focusFirstError'
import { usePreferences } from '../lib/preferences'
import { useSession } from '../lib/session'
import { EMAIL_PATTERN, MAX_LENGTH, MIN_PASSWORD_LENGTH, PHONE_PATTERN, USERNAME_PATTERN } from '../lib/validation'

type FormValues = RegistrationData

const FIELD_ORDER = ['full_name', 'username', 'email', 'phone_number', 'preferred_language', 'password', 'password_confirm'] as const

/** Check the form before sending it. Returns one message per invalid field. */
function validate(values: FormValues, t: TFunction): FieldErrors {
  const errors: FieldErrors = {}
  const fullName = values.full_name.trim()
  const username = values.username.trim()
  const email = values.email.trim()
  const phone = values.phone_number.trim()

  if (!fullName) errors.full_name = t('auth.errors.fullNameRequired')
  else if (fullName.length > MAX_LENGTH.full_name) errors.full_name = t('auth.errors.tooLong')

  if (!username) errors.username = t('auth.errors.usernameRequired')
  else if (username.length > MAX_LENGTH.username) errors.username = t('auth.errors.tooLong')
  else if (!USERNAME_PATTERN.test(username)) errors.username = t('auth.errors.usernameInvalid')

  if (!email) errors.email = t('auth.errors.emailRequired')
  else if (!EMAIL_PATTERN.test(email)) errors.email = t('auth.errors.emailInvalid')

  if (phone && (phone.length > MAX_LENGTH.phone_number || !PHONE_PATTERN.test(phone))) {
    errors.phone_number = t('auth.errors.phoneInvalid')
  }

  if (!values.password) errors.password = t('auth.errors.passwordRequired')
  else if (values.password.length < MIN_PASSWORD_LENGTH) errors.password = t('auth.errors.passwordTooShort')
  else if (/^\d+$/.test(values.password)) errors.password = t('auth.errors.passwordNumeric')

  if (!values.password_confirm) errors.password_confirm = t('auth.errors.confirmRequired')
  else if (values.password_confirm !== values.password) errors.password_confirm = t('auth.errors.passwordMismatch')

  return errors
}

/** Create a resident account. The user verifies their email before logging in. */
export function RegisterPage() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const { user } = useSession()
  const formRef = useRef<HTMLFormElement>(null)
  const alertRef = useRef<HTMLDivElement>(null)
  const [values, setValues] = useState<FormValues>({
    full_name: '',
    username: '',
    email: '',
    phone_number: '',
    preferred_language: language,
    password: '',
    password_confirm: '',
  })
  const [errors, setErrors] = useState<FieldErrors>({})
  const [busy, setBusy] = useState(false)
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null)

  if (user) {
    return <Navigate to="/" replace />
  }

  function update(field: keyof FormValues, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => ({ ...current, [field]: '' }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const found = validate(values, t)
    setErrors(found)
    if (focusFirstError(formRef.current, found, FIELD_ORDER)) {
      return
    }

    setBusy(true)

    try {
      const email = values.email.trim()
      await register({
        ...values,
        full_name: values.full_name.trim(),
        username: values.username.trim(),
        email,
        phone_number: values.phone_number.trim(),
      })
      setRegisteredEmail(email)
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

  if (registeredEmail) {
    return (
      <AuthShell title={t('auth.register.successTitle')} description={t('auth.register.successDescription', { email: registeredEmail })}>
        <div className="flex items-center gap-gutter-sm rounded-base bg-sage-tint px-gutter-md py-3 text-body-md text-sage-deep" role="status">
          <MailCheck size={20} aria-hidden="true" className="shrink-0" />
          {t('auth.register.successNote')}
        </div>
        <div className="flex flex-col gap-gutter-sm">
          <p className="text-body-md text-warm-taupe">{t('auth.register.noEmail')}</p>
          <ResendVerification email={registeredEmail} />
        </div>
        <Link to="/login" className="inline-flex w-full items-center justify-center rounded-base bg-terracotta-deep px-gutter-lg py-3.5 text-label-lg text-white transition-colors duration-150 hover:bg-main-text">
          {t('auth.register.goToLogin')}
        </Link>
      </AuthShell>
    )
  }

  const fieldError = (field: keyof FormValues) => errors[field] || undefined

  return (
    <AuthShell title={t('auth.register.title')} description={t('auth.register.description')}>
      {errors[FORM_ERROR_KEY] && <FormAlert tone="error" ref={alertRef}>{errors[FORM_ERROR_KEY]}</FormAlert>}

      <form ref={formRef} noValidate onSubmit={handleSubmit} className="flex flex-col gap-gutter-md" aria-label={t('auth.register.title')}>
        <TextField
          label={t('auth.fields.fullName')}
          name="full_name"
          autoComplete="name"
          maxLength={MAX_LENGTH.full_name}
          value={values.full_name}
          error={fieldError('full_name')}
          onChange={(event) => update('full_name', event.target.value)}
        />
        <div className="grid gap-gutter-md sm:grid-cols-2">
          <TextField
            label={t('auth.fields.username')}
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={MAX_LENGTH.username}
            hint={t('auth.hints.username')}
            value={values.username}
            error={fieldError('username')}
            onChange={(event) => update('username', event.target.value)}
          />
          <TextField
            label={t('auth.fields.phone')}
            name="phone_number"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            optional
            maxLength={MAX_LENGTH.phone_number}
            hint={t('auth.hints.phone')}
            value={values.phone_number}
            error={fieldError('phone_number')}
            onChange={(event) => update('phone_number', event.target.value)}
          />
        </div>
        <TextField
          label={t('auth.fields.email')}
          name="email"
          type="email"
          autoComplete="email"
          spellCheck={false}
          hint={t('auth.hints.email')}
          value={values.email}
          error={fieldError('email')}
          onChange={(event) => update('email', event.target.value)}
        />

        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-label-lg text-main-text">{t('auth.fields.language')}</legend>
          <div className="grid grid-cols-2 gap-gutter-sm">
            {LANGUAGES.map((option: Language) => (
              <label
                key={option}
                className={`flex cursor-pointer items-center gap-gutter-sm rounded-base border px-3.5 py-3 text-body-md transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-terracotta-deep ${
                  values.preferred_language === option ? 'border-terracotta-deep bg-terracotta-tint' : 'border-neutral-border bg-white hover:bg-neutral-subtle'
                }`}
              >
                <input
                  type="radio"
                  name="preferred_language"
                  value={option}
                  checked={values.preferred_language === option}
                  onChange={() => update('preferred_language', option)}
                  className="accent-terracotta-deep"
                />
                <span lang={option}>{t(`language.${option}`)}</span>
              </label>
            ))}
          </div>
          {errors.preferred_language && <p className="text-label-sm text-terracotta-deep">{errors.preferred_language}</p>}
        </fieldset>

        <div className="grid gap-gutter-md sm:grid-cols-2">
          <PasswordField
            label={t('auth.fields.password')}
            name="password"
            autoComplete="new-password"
            hint={t('auth.hints.password')}
            value={values.password}
            error={fieldError('password')}
            onChange={(event) => update('password', event.target.value)}
          />
          <PasswordField
            label={t('auth.fields.confirmPassword')}
            name="password_confirm"
            autoComplete="new-password"
            value={values.password_confirm}
            error={fieldError('password_confirm')}
            onChange={(event) => update('password_confirm', event.target.value)}
          />
        </div>

        <SubmitButton busy={busy} busyLabel={t('auth.register.submitting')}>{t('auth.register.submit')}</SubmitButton>
      </form>

      <p className="text-body-md text-warm-taupe">
        {t('auth.register.haveAccount')}{' '}
        <Link to="/login" className="text-label-lg text-terracotta-deep underline-offset-2 hover:underline">{t('auth.register.loginLink')}</Link>
      </p>
    </AuthShell>
  )
}
