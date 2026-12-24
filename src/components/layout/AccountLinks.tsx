import { UserRound } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { useSession } from '../../lib/session'

interface AccountLinksProps {
  /** Called after a link or button is used, for example to close the mobile menu. */
  onNavigate?: () => void
}

/**
 * Login link for guests; the user's name and a log out button once logged in.
 * Shows nothing until the session check finishes, so a logged-in user does
 * not see the login link flash on page load.
 */
export function AccountLinks({ onNavigate }: AccountLinksProps) {
  const { t } = useTranslation()
  const { user, ready, signOut } = useSession()
  const [signingOut, setSigningOut] = useState(false)

  if (!ready) {
    return null
  }

  if (!user) {
    return (
      <Link to="/login" onClick={onNavigate} className="px-2 py-2 text-label-lg text-main-text transition-colors duration-150 hover:text-terracotta-deep">
        {t('nav.login')}
      </Link>
    )
  }

  async function handleSignOut() {
    setSigningOut(true)
    try {
      await signOut()
    } catch {
      // The user is logged out locally even if the request failed.
    } finally {
      setSigningOut(false)
      onNavigate?.()
    }
  }

  return (
    <div className="flex items-center gap-gutter-sm">
      <span className="flex max-w-48 items-center gap-1.5 text-label-lg text-main-text">
        <UserRound size={18} aria-hidden="true" className="shrink-0 text-warm-taupe" />
        <span className="truncate" title={user.full_name}>
          <span className="sr-only">{t('nav.signedInAs')} </span>
          {user.full_name || user.username}
        </span>
      </span>
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className="rounded-base px-2 py-2 text-label-lg text-warm-taupe transition-colors duration-150 hover:text-terracotta-deep disabled:cursor-wait"
      >
        {t('nav.logout')}
      </button>
    </div>
  )
}
