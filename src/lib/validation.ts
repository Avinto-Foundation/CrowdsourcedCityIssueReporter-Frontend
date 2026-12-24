/** A simple email check: something@something.something, with no spaces. */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Characters Django allows in a username. */
export const USERNAME_PATTERN = /^[\w.@+-]+$/

/** Digits, spaces, dashes and an optional leading plus sign. */
export const PHONE_PATTERN = /^\+?[\d\s-]+$/

/** Field lengths from the backend's User model. */
export const MAX_LENGTH = { username: 150, full_name: 150, phone_number: 20 } as const

/** Django's minimum password length. */
export const MIN_PASSWORD_LENGTH = 8
