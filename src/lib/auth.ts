import { apiFetch, resetCsrfToken } from './api'
import type { Language } from './dates'

/** The account roles, by the names the backend uses. */
export type UserRole = 'Registered User' | 'Municipality Staff' | 'District Admin' | 'Superadmin'

/** The logged-in user, as returned by login and the profile endpoint. */
export interface AuthUser {
  id: number
  username: string
  full_name: string
  email: string
  /** Login and the profile both include it, so it survives a page reload. */
  role: UserRole
  preferred_language: Language
}

export interface RegistrationData {
  username: string
  full_name: string
  email: string
  phone_number: string
  preferred_language: Language
  password: string
  password_confirm: string
}

interface MessageResponse {
  message: string
}

/**
 * Create an account. The backend sends a verification email; the user cannot
 * log in until the link in it has been opened.
 */
export function register(data: RegistrationData): Promise<MessageResponse & { user: AuthUser }> {
  return apiFetch('/auth/register/', { method: 'POST', body: data })
}

/**
 * Log in with an email address or username. On success the backend sets the
 * login cookies. An unverified account is refused with status 403.
 */
export async function login(loginName: string, password: string): Promise<AuthUser> {
  const response = await apiFetch<MessageResponse & { user: AuthUser }>('/auth/login/', {
    method: 'POST',
    body: { login: loginName, password },
  })

  return response.user
}

/** Log out and clear the login cookies. */
export async function logout(): Promise<void> {
  try {
    await apiFetch('/auth/logout/', { method: 'POST' })
  } finally {
    // Django gives a new CSRF token after the session changes.
    resetCsrfToken()
  }
}

/** The logged-in user's profile. Throws an ApiError with status 401 for guests. */
export function getProfile(signal?: AbortSignal): Promise<AuthUser> {
  return apiFetch('/auth/profile/', { signal })
}

/**
 * Send the verification email again. The backend gives the same answer
 * whether or not an unverified account exists for the address.
 */
export function resendVerification(email: string): Promise<MessageResponse> {
  return apiFetch('/auth/resend-verification/', { method: 'POST', body: { email } })
}

/**
 * Verify an email address with the token from the verification link.
 * Throws an ApiError with status 400 when the link is invalid or has expired.
 * A link that was already used still succeeds.
 */
export function verifyEmail(token: string, signal?: AbortSignal): Promise<MessageResponse> {
  return apiFetch('/auth/verify-email/', { query: { token }, signal })
}

/**
 * Ask for a password reset link by email. The backend gives the same answer
 * whether or not an account uses the address.
 */
export function requestPasswordReset(email: string): Promise<MessageResponse> {
  return apiFetch('/auth/password-reset/', { method: 'POST', body: { email } })
}

export interface PasswordResetData {
  /** `uid` and `token` come from the reset link in the email. */
  uid: string
  token: string
  new_password: string
  confirm_new_password: string
}

/**
 * Choose a new password with the uid and token from the reset link. On
 * success the backend logs the account out everywhere. Throws an ApiError
 * with status 400 for an invalid, expired or used link (under `detail`) or a
 * rejected password (under the field name).
 */
export function confirmPasswordReset(data: PasswordResetData): Promise<MessageResponse> {
  return apiFetch('/auth/password-reset/confirm/', { method: 'POST', body: data })
}

