import { LoaderCircle } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'

import { AuthShell } from '../components/auth/AuthShell'
import { ResendVerification } from '../components/auth/ResendVerification'
import { buttonClass } from '../components/ui/buttonStyles'
import { ApiError } from '../lib/api'
import { verifyEmail } from '../lib/auth'
import { useAsync } from '../lib/useAsync'

const never = () => new Promise<never>(() => {})

/** Announces the outcome to screen readers, since the page changes after "Checking…". */
function Outcome({ children }: { children: string }) {
  return (
    <p role="status" className="sr-only">
      {children}
    </p>
  )
}

/**
 * Opened from the link in the verification email (`/verify-email?token=…`).
 * Sends the token to the backend and shows the result: verified, an expired
 * or invalid link (with a way to get a new one), or a connection problem.
 * A link that was already used also counts as verified.
 */
export function VerifyEmailPage() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')?.trim() ?? ''
  const [attempt, setAttempt] = useState(0)
  const result = useAsync((signal) => (token ? verifyEmail(token, signal) : never()), [token, attempt])

  if (!token) {
    return (
      <AuthShell title={t('auth.verify.missingTitle')} description={t('auth.verify.missingDescription')}>
        <ResendVerification primary />
      </AuthShell>
    )
  }

  if (result.status === 'loading') {
    return (
      <AuthShell title={t('auth.verify.checkingTitle')} description={t('auth.verify.checkingDescription')}>
        <p role="status" className="flex items-center gap-gutter-sm text-body-md text-muted">
          <LoaderCircle size={20} aria-hidden="true" className="animate-spin text-teal motion-reduce:animate-none" />
          {t('auth.verify.checking')}
        </p>
      </AuthShell>
    )
  }

  if (result.status === 'success') {
    return (
      <AuthShell title={t('auth.verify.successTitle')} description={t('auth.verify.successDescription')}>
        <Outcome>{t('auth.verify.successTitle')}</Outcome>
        <Link to="/login" className={`${buttonClass()} w-full`}>
          {t('auth.login.submit')}
        </Link>
      </AuthShell>
    )
  }

  // The backend answers 400 for a link that is invalid, expired or no longer matches the account.
  if (result.error instanceof ApiError && result.error.status === 400) {
    return (
      <AuthShell title={t('auth.verify.invalidTitle')} description={t('auth.verify.invalidDescription')}>
        <Outcome>{t('auth.verify.invalidTitle')}</Outcome>
        <ResendVerification primary />
      </AuthShell>
    )
  }

  return (
    <AuthShell title={t('auth.verify.failedTitle')} description={t('auth.verify.failedDescription')}>
      <Outcome>{t('auth.verify.failedTitle')}</Outcome>
      <button type="button" onClick={() => setAttempt((count) => count + 1)} className={`${buttonClass()} w-full`}>
        {t('auth.verify.retry')}
      </button>
    </AuthShell>
  )
}
