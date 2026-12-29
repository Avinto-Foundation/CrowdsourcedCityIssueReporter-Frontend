import type { TFunction } from 'i18next'

import { ApiError } from './api'

/** Messages for each form field, keyed by the backend field name. */
export type FieldErrors = Record<string, string>

/** Field name the backend uses for errors that belong to the whole form. */
export const FORM_ERROR_KEY = 'non_field_errors'

// Known backend (Django REST Framework) messages and their translation keys.
// Anything not listed is shown as the backend wrote it.
const KNOWN_MESSAGES: [RegExp, string][] = [
  [/^Invalid login credentials/, 'auth.errors.invalidCredentials'],
  [/^A user with that username already exists/, 'auth.errors.usernameTaken'],
  [/^An account with this email already exists/, 'auth.errors.emailTaken'],
  // Django's own wording, which staff account creation gives.
  [/^user with this email already exists/i, 'auth.errors.emailTaken'],
  [/^Enter a valid username/, 'auth.errors.usernameInvalid'],
  [/^Enter a valid email address/, 'auth.errors.emailInvalid'],
  [/^This password is too short/, 'auth.errors.passwordTooShort'],
  [/^This password is too common/, 'auth.errors.passwordTooCommon'],
  [/^This password is entirely numeric/, 'auth.errors.passwordNumeric'],
  [/^The password is too similar/, 'auth.errors.passwordTooSimilar'],
  [/^(New p|P)asswords do not match/, 'auth.errors.passwordMismatch'],
  [/^This field (is required|may not be blank)/, 'auth.errors.required'],
  [/^Ensure this field has no more than/, 'auth.errors.tooLong'],
  [/^Please verify your email address/, 'auth.errors.unverified'],
]

/** Translate a backend message when it is a known one. */
export function translateServerMessage(message: string, t: TFunction): string {
  const match = KNOWN_MESSAGES.find(([pattern]) => pattern.test(message))

  return match ? t(match[1]) : message
}

/**
 * Turn a failed request into one message per field. Validation errors (400)
 * map to their fields; anything else, including a lost connection, becomes a
 * form-wide message under FORM_ERROR_KEY.
 */
export function errorsFromRequest(error: unknown, t: TFunction): FieldErrors {
  if (!(error instanceof ApiError)) {
    return { [FORM_ERROR_KEY]: t('auth.errors.network') }
  }

  const errors: FieldErrors = {}

  if (error.status === 400 && error.data && typeof error.data === 'object') {
    for (const [field, value] of Object.entries(error.data as Record<string, unknown>)) {
      const messages = Array.isArray(value) ? value : [value]
      const first = messages.find((message): message is string => typeof message === 'string')

      if (first) {
        errors[field === 'detail' ? FORM_ERROR_KEY : field] = translateServerMessage(first, t)
      }
    }
  }

  if (Object.keys(errors).length === 0) {
    errors[FORM_ERROR_KEY] = error.status >= 500 ? t('auth.errors.server') : translateServerMessage(error.message, t)
  }

  return errors
}
