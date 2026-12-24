import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { getProfile, logout as logoutRequest, type AuthUser } from './auth'

interface Session {
  /** The logged-in user, or null for a guest. */
  user: AuthUser | null
  /** False until the first profile check has finished. */
  ready: boolean
  /** Record a successful login. */
  signIn: (user: AuthUser) => void
  /** Log out on the server and forget the user. */
  signOut: () => Promise<void>
}

const SessionContext = createContext<Session | null>(null)

function isAuthUser(value: unknown): value is AuthUser {
  return Boolean(value && typeof value === 'object' && typeof (value as AuthUser).username === 'string')
}

/**
 * Keeps track of who is logged in. On start it asks the backend for the
 * profile; a 401 (after the automatic token refresh) means a guest.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const controller = new AbortController()

    getProfile(controller.signal)
      .then((profile) => {
        if (isAuthUser(profile)) {
          // A login that happened while the check was running wins.
          setUser((current) => current ?? profile)
        }
      })
      .catch(() => {
        // Guests, and a backend that cannot be reached, are treated as logged out.
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setReady(true)
        }
      })

    return () => controller.abort()
  }, [])

  const signIn = useCallback((next: AuthUser) => {
    setUser(next)
    setReady(true)
  }, [])

  const signOut = useCallback(async () => {
    try {
      await logoutRequest()
    } finally {
      setUser(null)
    }
  }, [])

  const value = useMemo<Session>(() => ({ user, ready, signIn, signOut }), [user, ready, signIn, signOut])

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

// eslint-disable-next-line react/only-export-components -- the hook belongs with its provider
export function useSession(): Session {
  const session = useContext(SessionContext)

  if (!session) {
    throw new Error('useSession must be used inside SessionProvider.')
  }

  return session
}
