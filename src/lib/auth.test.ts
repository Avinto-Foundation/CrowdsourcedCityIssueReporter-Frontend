import { describe, expect, it } from 'vitest'

import { ApiError } from './api'
import { getProfile, login, logout, register, resendVerification } from './auth'
import { guestAuth, jsonResponse, makeUser, mockApi, type MockRequest } from '../test/mockApi'

/** Record every request and answer with the given body for non-CSRF paths. */
function recordRequests(answer: (url: URL, request: MockRequest) => unknown) {
  const requests: { path: string; request: MockRequest }[] = []
  mockApi((url, request) => {
    requests.push({ path: url.pathname, request })
    return url.pathname === '/api/auth/csrf/' ? guestAuth(url) : answer(url, request)
  })
  return requests
}

describe('account API', () => {
  it('registers with the form data and the CSRF token', async () => {
    const requests = recordRequests(() => jsonResponse(201, { message: 'Account created successfully.', user: makeUser() }))
    const data = {
      username: 'sita',
      full_name: 'Sita Shrestha',
      email: 'sita@example.com',
      phone_number: '',
      preferred_language: 'ne' as const,
      password: 'valley-pass-2026',
      password_confirm: 'valley-pass-2026',
    }

    await register(data)

    const sent = requests.find((entry) => entry.path === '/api/auth/register/')
    expect(sent?.request.method).toBe('POST')
    expect(sent?.request.body).toEqual(data)
    expect(sent?.request.headers.get('X-CSRFToken')).toBe('test-csrf-token')
  })

  it('logs in with an email or username and returns the user', async () => {
    const user = makeUser()
    const requests = recordRequests(() => ({ message: 'Login successful.', user }))

    await expect(login('sita@example.com', 'secret-pass')).resolves.toEqual(user)

    const sent = requests.find((entry) => entry.path === '/api/auth/login/')
    expect(sent?.request.body).toEqual({ login: 'sita@example.com', password: 'secret-pass' })
  })

  it('throws the backend error when login is refused', async () => {
    recordRequests(() => jsonResponse(403, { detail: 'Please verify your email address before logging in.', email_verification_required: true }))

    const error = await login('sita', 'secret-pass').catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).status).toBe(403)
  })

  it('logs out and fetches a new CSRF token for the next change', async () => {
    const requests = recordRequests(() => ({ message: 'ok' }))

    await logout()
    await resendVerification('sita@example.com')

    const paths = requests.map((entry) => entry.path)
    expect(paths.filter((path) => path === '/api/auth/csrf/').length).toBeGreaterThanOrEqual(1)
    expect(paths.indexOf('/api/auth/logout/')).toBeLessThan(paths.lastIndexOf('/api/auth/csrf/'))
  })

  it('reads the profile of the logged-in user, including their role', async () => {
    const user = makeUser({ role: 'Municipality Staff' })
    recordRequests(() => user)

    await expect(getProfile()).resolves.toEqual(user)
    await expect(getProfile()).resolves.toHaveProperty('role', 'Municipality Staff')
  })

  it('sends the address when asking for a new verification email', async () => {
    const requests = recordRequests(() => ({ message: 'sent' }))

    await resendVerification('sita@example.com')

    const sent = requests.find((entry) => entry.path === '/api/auth/resend-verification/')
    expect(sent?.request.method).toBe('POST')
    expect(sent?.request.body).toEqual({ email: 'sita@example.com' })
  })
})
