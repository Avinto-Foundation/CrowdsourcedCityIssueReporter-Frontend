import type { TFunction } from 'i18next'
import { ArrowLeft, MailCheck } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { ErrorMessage } from '../components/forms/ErrorMessage'
import { FormAlert } from '../components/forms/FormAlert'
import { PasswordField } from '../components/forms/PasswordField'
import { SelectField } from '../components/forms/SelectField'
import { SubmitButton } from '../components/forms/SubmitButton'
import { TextField } from '../components/forms/TextField'
import { AdminOnly } from '../components/staff/AdminOnly'
import { buttonClass, textLinkClass } from '../components/ui/buttonStyles'
import { createStaffAccount, CREATABLE_ROLES, type CreatableRole } from '../lib/admin'
import { focusFirstError } from '../lib/focusFirstError'
import { errorsFromRequest, FORM_ERROR_KEY, type FieldErrors } from '../lib/formErrors'
import { listDistricts, listMunicipalities } from '../lib/issues'
import { usePreferences } from '../lib/preferences'
import { useAsync } from '../lib/useAsync'
import { EMAIL_PATTERN, MAX_LENGTH, MIN_PASSWORD_LENGTH, PHONE_PATTERN, USERNAME_PATTERN } from '../lib/validation'

interface FormValues {
  full_name: string
  email: string
  username: string
  phone_number: string
  password: string
  password_confirm: string
  role_name: CreatableRole
  district: string
  municipality: string
}

const EMPTY: FormValues = {
  full_name: '',
  email: '',
  username: '',
  phone_number: '',
  password: '',
  password_confirm: '',
  role_name: 'Municipality Staff',
  district: '',
  municipality: '',
}

// Same order as the fields on the page, so focus goes to the first one with an error.
const FIELD_ORDER = ['full_name', 'email', 'username', 'phone_number', 'password', 'password_confirm', 'role_name', 'district', 'municipality'] as const

function validate(values: FormValues, t: TFunction): FieldErrors {
  const errors: FieldErrors = {}
  const fullName = values.full_name.trim()
  const username = values.username.trim()
  const email = values.email.trim()
  const phone = values.phone_number.trim()

  if (!fullName) errors.full_name = t('auth.errors.fullNameRequired')
  else if (fullName.length > MAX_LENGTH.full_name) errors.full_name = t('auth.errors.tooLong')

  if (!email) errors.email = t('auth.errors.emailRequired')
  else if (!EMAIL_PATTERN.test(email)) errors.email = t('auth.errors.emailInvalid')

  if (!username) errors.username = t('auth.errors.usernameRequired')
  else if (username.length > MAX_LENGTH.username) errors.username = t('auth.errors.tooLong')
  else if (!USERNAME_PATTERN.test(username)) errors.username = t('auth.errors.usernameInvalid')

  if (phone && (phone.length > MAX_LENGTH.phone_number || !PHONE_PATTERN.test(phone))) {
    errors.phone_number = t('auth.errors.phoneInvalid')
  }

  if (!values.password) errors.password = t('auth.errors.passwordRequired')
  else if (values.password.length < MIN_PASSWORD_LENGTH) errors.password = t('auth.errors.passwordTooShort')
  else if (/^\d+$/.test(values.password)) errors.password = t('auth.errors.passwordNumeric')

  if (!values.password_confirm) errors.password_confirm = t('auth.errors.confirmRequired')
  else if (values.password_confirm !== values.password) errors.password_confirm = t('auth.errors.passwordMismatch')

  if (!values.district) errors.district = t('accounts.form.districtRequired')
  if (values.role_name === 'Municipality Staff' && !values.municipality) errors.municipality = t('accounts.form.municipalityRequired')

  return errors
}

/** The Superadmin creates a District Admin or Municipality Staff account. */
export function CreateStaffAccountPage() {
  return (
    <AdminOnly superadminOnly>
      <CreateStaffForm />
    </AdminOnly>
  )
}

function CreateStaffForm() {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const nepali = language === 'ne'
  const formRef = useRef<HTMLFormElement>(null)
  const alertRef = useRef<HTMLDivElement>(null)
  const [values, setValues] = useState<FormValues>(EMPTY)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState<{ name: string; email: string } | null>(null)
  const districts = useAsync((signal) => listDistricts(signal), [])
  const districtId = Number(values.district)
  const municipalities = useAsync(
    (signal) => (values.role_name === 'Municipality Staff' && districtId ? listMunicipalities(districtId, signal) : Promise.resolve([])),
    [values.role_name, districtId],
  )

  function update(changes: Partial<FormValues>) {
    setValues((current) => ({ ...current, ...changes }))
    setErrors((current) => {
      const next: FieldErrors = { ...current, [FORM_ERROR_KEY]: '' }
      for (const field of Object.keys(changes)) next[field] = ''
      return next
    })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validate(values, t)
    setErrors(found)
    if (focusFirstError(formRef.current, found, FIELD_ORDER)) return

    setBusy(true)
    try {
      const staff = values.role_name === 'Municipality Staff'
      const email = values.email.trim()
      await createStaffAccount({
        full_name: values.full_name.trim(),
        email,
        username: values.username.trim(),
        phone_number: values.phone_number.trim(),
        password: values.password,
        password_confirm: values.password_confirm,
        role_name: values.role_name,
        district: Number(values.district),
        municipality: staff ? Number(values.municipality) : null,
      })
      setCreated({ name: values.full_name.trim(), email })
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

  const fieldError = (field: keyof FormValues) => errors[field] || undefined
  const back = (
    <Link to="/staff/accounts" className={`inline-flex items-center gap-1.5 self-start ${textLinkClass}`}>
      <ArrowLeft size={18} aria-hidden="true" />
      {t('accounts.back')}
    </Link>
  )

  if (created) {
    return (
      <div className="mx-(--page-mx) flex max-w-2xl flex-col gap-gutter-lg px-gutter-md py-(--page-pad-y) sm:px-page-margin">
        {back}
        <h1 className="text-headline-lg text-balance text-teal">{t('accounts.form.successTitle')}</h1>
        <div role="status" className="flex gap-gutter-sm rounded-sm bg-leaf-tint px-gutter-md py-3 text-body-md text-leaf">
          <MailCheck size={20} aria-hidden="true" className="mt-0.5 shrink-0" />
          <p>{t('accounts.form.successNote', { name: created.name, email: created.email })}</p>
        </div>
        <div className="flex flex-wrap gap-gutter-sm">
          <button type="button" onClick={() => { setValues(EMPTY); setErrors({}); setCreated(null) }} className={buttonClass('secondary')}>
            {t('accounts.form.another')}
          </button>
          <Link to="/staff/accounts" className={buttonClass()}>{t('accounts.form.toList')}</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="mx-(--page-mx) flex max-w-2xl flex-col gap-gutter-lg px-gutter-md py-(--page-pad-y) sm:px-page-margin">
      {back}
      <div className="flex flex-col gap-gutter-sm">
        <h1 className="text-headline-lg text-balance text-teal">{t('accounts.form.title')}</h1>
        <p className="text-body-md text-pretty text-muted">{t('accounts.form.description')}</p>
      </div>

      {errors[FORM_ERROR_KEY] && <FormAlert tone="error" ref={alertRef}>{errors[FORM_ERROR_KEY]}</FormAlert>}

      <form ref={formRef} noValidate onSubmit={handleSubmit} aria-label={t('accounts.form.title')} className="flex flex-col gap-gutter-md rounded-lg border border-line bg-surface p-gutter-md sm:p-gutter-lg">
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1.5 text-label-lg text-ink">{t('accounts.form.role')}</legend>
          <div className="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
            {CREATABLE_ROLES.map((role) => (
              <label
                key={role}
                className={`flex cursor-pointer items-start gap-gutter-sm rounded-sm border px-3.5 py-2.5 text-body-md transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-teal ${
                  values.role_name === role ? 'border-teal bg-teal-tint' : 'border-line bg-surface hover:border-line-strong'
                }`}
              >
                <input
                  type="radio"
                  name="role_name"
                  value={role}
                  checked={values.role_name === role}
                  onChange={() => update({ role_name: role, municipality: '' })}
                  className="mt-1.5 accent-teal"
                />
                <span className="flex flex-col">
                  <span className="font-semibold text-ink">{t(`staff.roles.${role}`)}</span>
                  <span className="text-label-sm text-muted">{t(`accounts.form.roleHints.${role}`)}</span>
                </span>
              </label>
            ))}
          </div>
          {errors.role_name && <ErrorMessage>{errors.role_name}</ErrorMessage>}
        </fieldset>

        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
          <SelectField
            label={t('accounts.form.district')}
            name="district"
            value={values.district}
            error={fieldError('district') ?? (districts.status === 'error' ? t('accounts.form.placesError') : undefined)}
            disabled={districts.status !== 'success'}
            onChange={(event) => update({ district: event.target.value, municipality: '' })}
          >
            <option value="">{t('accounts.form.chooseDistrict')}</option>
            {districts.status === 'success' && districts.data.results.map((district) => (
              <option key={district.id} value={district.id}>{nepali ? district.district_name_ne : district.district_name}</option>
            ))}
          </SelectField>
          {values.role_name === 'Municipality Staff' && (
            <SelectField
              label={t('accounts.form.municipality')}
              name="municipality"
              value={values.municipality}
              error={fieldError('municipality') ?? (municipalities.status === 'error' ? t('accounts.form.placesError') : undefined)}
              hint={values.district ? undefined : t('accounts.form.districtFirst')}
              disabled={!values.district || municipalities.status !== 'success'}
              onChange={(event) => update({ municipality: event.target.value })}
            >
              <option value="">{t('accounts.form.chooseMunicipality')}</option>
              {municipalities.status === 'success' && municipalities.data.map((municipality) => (
                <option key={municipality.id} value={municipality.id}>{nepali ? municipality.municipality_name_ne : municipality.municipality_name}</option>
              ))}
            </SelectField>
          )}
        </div>

        <TextField label={t('auth.fields.fullName')} name="full_name" autoComplete="off" maxLength={MAX_LENGTH.full_name} value={values.full_name} error={fieldError('full_name')} onChange={(event) => update({ full_name: event.target.value })} />
        <TextField label={t('auth.fields.email')} name="email" type="email" autoComplete="off" spellCheck={false} hint={t('accounts.form.emailHint')} value={values.email} error={fieldError('email')} onChange={(event) => update({ email: event.target.value })} />
        <TextField label={t('auth.fields.username')} name="username" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={MAX_LENGTH.username} hint={t('auth.hints.username')} value={values.username} error={fieldError('username')} onChange={(event) => update({ username: event.target.value })} />
        <TextField label={t('auth.fields.phone')} name="phone_number" type="tel" autoComplete="off" inputMode="tel" optional maxLength={MAX_LENGTH.phone_number} value={values.phone_number} error={fieldError('phone_number')} onChange={(event) => update({ phone_number: event.target.value })} />
        <PasswordField label={t('accounts.form.password')} name="password" autoComplete="new-password" hint={t('accounts.form.passwordHint')} value={values.password} error={fieldError('password')} onChange={(event) => update({ password: event.target.value })} />
        <PasswordField label={t('auth.fields.confirmPassword')} name="password_confirm" autoComplete="new-password" value={values.password_confirm} error={fieldError('password_confirm')} onChange={(event) => update({ password_confirm: event.target.value })} />

        <SubmitButton busy={busy} busyLabel={t('accounts.form.creating')}>{t('accounts.form.submit')}</SubmitButton>
      </form>
    </div>
  )
}
