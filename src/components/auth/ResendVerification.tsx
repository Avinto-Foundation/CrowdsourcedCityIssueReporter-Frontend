import { useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'

import { resendVerification } from '../../lib/auth'
import { EMAIL_PATTERN } from '../../lib/validation'
import { FormAlert } from '../forms/FormAlert'
import { TextField } from '../forms/TextField'
import { buttonClass } from '../ui/buttonStyles'

type ResendState = 'idle' | 'sending' | 'sent' | 'failed'

interface ResendVerificationProps {
  /** Address to send to. When missing, the user is asked for it. */
  email?: string
  /** True when resending is the main action on the page: a full-width primary button. */
  primary?: boolean
}

/** Button (and, when needed, an email field) to send the verification email again. */
export function ResendVerification({ email: knownEmail, primary = false }: ResendVerificationProps) {
  const { t } = useTranslation()
  const [email, setEmail] = useState(knownEmail ?? '')
  const [emailError, setEmailError] = useState<string>()
  const [state, setState] = useState<ResendState>('idle')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const address = email.trim()

    if (!EMAIL_PATTERN.test(address)) {
      setEmailError(address ? t('auth.errors.emailInvalid') : t('auth.errors.emailRequired'))
      return
    }

    setEmailError(undefined)
    setState('sending')

    try {
      await resendVerification(address)
      setState('sent')
    } catch {
      setState('failed')
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-gutter-sm" aria-label={t('auth.verify.resendForm')}>
      {!knownEmail && (
        <TextField
          label={t('auth.fields.email')}
          name="resend-email"
          type="email"
          autoComplete="email"
          value={email}
          error={emailError}
          onChange={(event) => setEmail(event.target.value)}
        />
      )}
      <button
        type="submit"
        disabled={state === 'sending'}
        className={primary ? `${buttonClass()} mt-gutter-sm w-full` : `${buttonClass('secondary')} self-start`}
      >
        {state === 'sending' ? t('auth.verify.sending') : t('auth.verify.resend')}
      </button>
      {state === 'sent' && <FormAlert tone="success">{t('auth.verify.sent')}</FormAlert>}
      {state === 'failed' && <FormAlert tone="error">{t('auth.errors.network')}</FormAlert>}
    </form>
  )
}
