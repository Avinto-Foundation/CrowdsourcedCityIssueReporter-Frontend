import { UserRound } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'

import { useSession } from '../../lib/session'

interface AccountLinksProps {
  /** Called after a link or button is used, for example to close the mobile menu. */
  onNavigate?: () => void
  /** Show only the person icon below 1280px, where the desktop header is short of room. */
  compact?: boolean
}

/**
 * Login link for guests; the user's name and a log out button once logged in.
 * Shows nothing until the session check finishes, so a logged-in user does
 * not see the login link flash on page load.
 */
export function AccountLinks({ onNavigate, compact = false }: AccountLinksProps) {
  const { t } = useTranslation()
  const { user, ready, signOut } = useSession()
  const [signingOut, setSigningOut] = useState(false)

  if (!ready) {
    return null
  }

  if (!user) {
    return (
      <Link to="/login" onClick={onNavigate} className="px-2 py-2 text-label-lg text-ink transition-colors duration-150 hover:text-teal">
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
      <span className={`flex items-center gap-1.5 text-label-lg text-ink ${compact ? 'max-w-40' : 'max-w-48'}`} title={user.full_name || user.username}>
        <UserRound size={18} aria-hidden="true" className="shrink-0 text-muted" />
        <span className={compact ? 'sr-only xl:not-sr-only xl:truncate' : 'truncate'}>
          <span className="sr-only">{t('nav.signedInAs')} </span>
          {user.full_name || user.username}
        </span>
      </span>
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        className="rounded-sm px-2 py-2 text-label-lg text-muted transition-colors duration-150 hover:text-teal disabled:cursor-wait"
      >
        {t('nav.logout')}
      </button>
    </div>
  )
}
