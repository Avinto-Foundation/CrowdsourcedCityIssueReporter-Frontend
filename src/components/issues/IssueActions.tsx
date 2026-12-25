import { Bell, BellRing, LoaderCircle, ThumbsUp } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useLocation } from 'react-router'

import { formatNumber } from '../../lib/dates'
import { followIssue, removeVote, supportIssue, unfollowIssue } from '../../lib/interactions'
import { usePreferences } from '../../lib/preferences'
import { useSession } from '../../lib/session'
import { isStaff } from '../../lib/staff'
import type { PublicIssueDetail } from '../../lib/types'
import { ErrorMessage } from '../forms/ErrorMessage'
import { actionError, useCanInteract } from './interactionUtils'
import { textLinkClass } from '../ui/buttonStyles'

/** A link to log in that brings the visitor back to this page. */
export function SignInLink({ children }: { children: string }) {
  const { pathname, search } = useLocation()

  return (
    <Link to="/login" state={{ from: `${pathname}${search}` }} className={textLinkClass}>
      {children}
    </Link>
  )
}

/** A toggle button: outlined when off, filled teal when on. */
function ToggleButton({ pressed, busy, onClick, icon, label }: { pressed: boolean; busy: boolean; onClick: () => void; icon: React.ReactNode; label: string }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      disabled={busy}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-gutter-sm rounded-sm border px-4 text-label-lg font-semibold transition-colors duration-150 disabled:cursor-wait disabled:opacity-75 ${
        pressed ? 'border-teal bg-teal text-white hover:bg-teal-deep' : 'border-teal/40 bg-surface text-teal hover:border-teal'
      }`}
    >
      {busy ? <LoaderCircle size={18} aria-hidden="true" className="animate-spin motion-reduce:animate-none" /> : icon}
      {label}
    </button>
  )
}

/**
 * Support, the support count, and Follow, under the description. Guests see
 * the count and a link to log in; staff accounts see the count and a link
 * to manage the report in their workspace.
 */
export function IssueActions({ issue }: { issue: PublicIssueDetail }) {
  const { t } = useTranslation()
  const { language } = usePreferences()
  const { user } = useSession()
  // A hidden report accepts no support or follows.
  const canInteract = useCanInteract() && !issue.is_hidden
  const [supported, setSupported] = useState(issue.user_vote === 'Up')
  const [supportCount, setSupportCount] = useState(issue.upvote_count)
  const [following, setFollowing] = useState(issue.is_subscribed)
  const [busy, setBusy] = useState<'support' | 'follow' | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function toggleSupport() {
    setBusy('support')
    setError(null)
    try {
      if (supported) {
        await removeVote(issue.id)
        setSupported(false)
        setSupportCount((count) => Math.max(0, count - 1))
      } else {
        const counts = await supportIssue(issue.id)
        setSupported(true)
        setSupportCount(counts.upvote_count)
      }
    } catch (failure) {
      setError(actionError(failure, t))
    } finally {
      setBusy(null)
    }
  }

  async function toggleFollow() {
    setBusy('follow')
    setError(null)
    try {
      if (following) await unfollowIssue(issue.id)
      else await followIssue(issue.id)
      setFollowing(!following)
    } catch (failure) {
      setError(actionError(failure, t))
    } finally {
      setBusy(null)
    }
  }

  const count = (
    <p aria-live="polite" className="inline-flex items-center gap-gutter-sm text-label-lg text-ink">
      <ThumbsUp size={18} aria-hidden="true" className="text-teal" />
      {t('issueDetail.support', { count: supportCount, number: formatNumber(supportCount, language) })}
    </p>
  )

  if (!canInteract) {
    return (
      <div className="flex flex-col gap-gutter-sm">
        {count}
        {!user && (
          <p className="text-body-sm text-muted">
            {t('actions.signIn')} <SignInLink>{t('actions.signInLink')}</SignInLink>
          </p>
        )}
        {isStaff(user) && (
          <Link to={`/staff/issues/${issue.id}`} className={`self-start text-label-lg ${textLinkClass}`}>{t('staff.manage')}</Link>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-gutter-md rounded-lg border border-line bg-surface p-gutter-md">
      {count}
      <div className="flex flex-wrap gap-gutter-sm">
        <ToggleButton
          pressed={supported}
          busy={busy === 'support'}
          onClick={toggleSupport}
          icon={<ThumbsUp size={18} aria-hidden="true" />}
          label={supported ? t('actions.supported') : t('actions.support')}
        />
        {!issue.is_reporter && (
          <ToggleButton
            pressed={following}
            busy={busy === 'follow'}
            onClick={toggleFollow}
            icon={following ? <BellRing size={18} aria-hidden="true" /> : <Bell size={18} aria-hidden="true" />}
            label={following ? t('actions.following') : t('actions.follow')}
          />
        )}
      </div>
      <p className="text-label-sm text-muted">
        {issue.is_reporter ? t('actions.reporterNote') : `${t('actions.supportHint')} ${t('actions.followHint')}`}
      </p>
      {error && <ErrorMessage role="alert">{error}</ErrorMessage>}
    </div>
  )
}
