import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'

import { getUnreadCount, NOTIFICATIONS_CHANGED } from '../../lib/notifications'
import { useSession } from '../../lib/session'

const REFRESH_MS = 60_000

/**
 * The signed-in user's unread notification count, or 0 for guests.
 * Refreshed on every page change, every minute while the tab is visible,
 * when the tab comes back into view, and after notifications are marked read.
 */
export function useUnreadCount(): number {
  const { user } = useSession()
  const userId = user?.id
  const { pathname } = useLocation()
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (userId === undefined) return
    let controller: AbortController | undefined

    const refresh = () => {
      if (document.visibilityState === 'hidden') return
      controller?.abort()
      controller = new AbortController()
      const { signal } = controller
      getUnreadCount(signal).then(
        (unread) => {
          if (!signal.aborted) setCount(unread)
        },
        () => {
          // Keep the last count; the next refresh tries again.
        },
      )
    }

    refresh()
    const timer = window.setInterval(refresh, REFRESH_MS)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener(NOTIFICATIONS_CHANGED, refresh)
    return () => {
      controller?.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener(NOTIFICATIONS_CHANGED, refresh)
    }
  }, [userId, pathname])

  return userId === undefined ? 0 : count
}
