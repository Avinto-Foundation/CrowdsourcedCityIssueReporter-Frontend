import { describe, expect, it } from 'vitest'

import i18n from '../i18n'
import { ApiError } from './api'
import { errorsFromRequest, FORM_ERROR_KEY, translateServerMessage } from './formErrors'

const t = i18n.t.bind(i18n)

describe('form errors', () => {
  it('maps validation errors to their fields and translates known messages', () => {
    const error = new ApiError(400, {
      username: ['A user with that username already exists.'],
      email: ['An account with this email already exists.'],
      password: ['This password is too common.', 'This password is entirely numeric.'],
    })

    expect(errorsFromRequest(error, t)).toEqual({
      username: 'This username is already taken.',
      email: 'An account with this email address already exists.',
      password: 'This password is too common. Choose a less predictable one.',
    })
  })

  it('shows Nepali messages when the interface is in Nepali', async () => {
    await i18n.changeLanguage('ne')

    const errors = errorsFromRequest(new ApiError(400, { non_field_errors: ['Invalid login credentials.'] }), t)

    expect(errors[FORM_ERROR_KEY]).toBe('इमेल, प्रयोगकर्ता नाम वा पासवर्ड मिलेन।')
  })

  it('keeps unknown backend messages as written', () => {
    expect(translateServerMessage('Something unexpected.', t)).toBe('Something unexpected.')
    expect(errorsFromRequest(new ApiError(400, { phone_number: ['Something unexpected.'] }), t)).toEqual({ phone_number: 'Something unexpected.' })
  })

  it('turns a detail message into a form-wide error', () => {
    const errors = errorsFromRequest(new ApiError(403, { detail: 'Please verify your email address before logging in.' }), t)

    expect(errors).toEqual({ [FORM_ERROR_KEY]: t('auth.errors.unverified') })
  })

  it('explains a lost connection and a server failure', () => {
    expect(errorsFromRequest(new TypeError('Failed to fetch'), t)[FORM_ERROR_KEY]).toBe(t('auth.errors.network'))
    expect(errorsFromRequest(new ApiError(500, '<html>'), t)[FORM_ERROR_KEY]).toBe(t('auth.errors.server'))
  })
})
