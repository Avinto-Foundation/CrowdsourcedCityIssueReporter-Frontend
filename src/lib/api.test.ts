import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { ApiError, apiFetch, buildUrl, resetCsrfToken } from './api'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const fetchMock = vi.fn<typeof fetch>()

function calls() {
  return fetchMock.mock.calls.map(([url, init]) => ({
    url: String(url),
    method: init?.method ?? 'GET',
    headers: new Headers(init?.headers),
    credentials: init?.credentials,
    body: init?.body,
  }))
}

beforeEach(() => {
  resetCsrfToken()
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('buildUrl', () => {
  it('adds the API prefix and skips empty query values', () => {
    expect(buildUrl('issues/', { page: 2, search: '', status: undefined, category: 3 }))
      .toBe('/api/issues/?page=2&category=3')
  })
})

describe('apiFetch', () => {
  it('sends GET requests with credentials and no CSRF token', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(200, { count: 0 }))

    await expect(apiFetch('/issues/')).resolves.toEqual({ count: 0 })

    const [request] = calls()
    expect(request.url).toBe('/api/issues/')
    expect(request.credentials).toBe('include')
    expect(request.headers.has('X-CSRFToken')).toBe(false)
  })

  it('fetches the CSRF token once and sends it on changes', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { csrfToken: 'token-1' }))
      .mockResolvedValueOnce(jsonResponse(201, { id: 1 }))
      .mockResolvedValueOnce(jsonResponse(200, { id: 1 }))

    await apiFetch('/issues/1/vote/', { method: 'POST', body: { vote_type: 'Up' } })
    await apiFetch('/issues/1/', { method: 'PATCH', body: { title: 'New' } })

    const [csrf, vote, edit] = calls()
    expect(csrf.url).toBe('/api/auth/csrf/')
    expect(vote.headers.get('X-CSRFToken')).toBe('token-1')
    expect(vote.headers.get('Content-Type')).toBe('application/json')
    expect(vote.body).toBe(JSON.stringify({ vote_type: 'Up' }))
    expect(edit.headers.get('X-CSRFToken')).toBe('token-1')
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('sends form data without a JSON content type', async () => {
    const form = new FormData()
    form.append('image_type', 'Reporter')
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { csrfToken: 'token-1' }))
      .mockResolvedValueOnce(jsonResponse(201, { id: 5 }))

    await apiFetch('/issues/1/images/', { method: 'POST', body: form })

    const upload = calls()[1]
    expect(upload.body).toBe(form)
    expect(upload.headers.has('Content-Type')).toBe(false)
  })

  it('refreshes an expired login once and retries the request', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { detail: 'Invalid or expired access token.' }))
      .mockResolvedValueOnce(jsonResponse(200, { csrfToken: 'token-1' }))
      .mockResolvedValueOnce(jsonResponse(200, { message: 'Token refreshed successfully.' }))
      .mockResolvedValueOnce(jsonResponse(200, { username: 'sita' }))

    await expect(apiFetch('/auth/profile/')).resolves.toEqual({ username: 'sita' })

    expect(calls().map((request) => `${request.method} ${request.url}`)).toEqual([
      'GET /api/auth/profile/',
      'GET /api/auth/csrf/',
      'POST /api/auth/refresh/',
      'GET /api/auth/profile/',
    ])
  })

  it('throws the original 401 when the refresh fails', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(401, { detail: 'Invalid or expired access token.' }))
      .mockResolvedValueOnce(jsonResponse(200, { csrfToken: 'token-1' }))
      .mockResolvedValueOnce(jsonResponse(401, { detail: 'Token is invalid or expired' }))

    await expect(apiFetch('/auth/profile/')).rejects.toMatchObject({
      status: 401,
      message: 'Invalid or expired access token.',
    })
  })

  it('does not try to refresh after a failed login', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { csrfToken: 'token-1' }))
      .mockResolvedValueOnce(jsonResponse(401, { detail: 'Invalid login details.' }))

    await expect(apiFetch('/auth/login/', { method: 'POST', body: {} })).rejects.toBeInstanceOf(ApiError)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('gets a new CSRF token and retries once when the token is stale', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { csrfToken: 'old' }))
      .mockResolvedValueOnce(jsonResponse(403, { detail: 'CSRF Failed: CSRF token incorrect.' }))
      .mockResolvedValueOnce(jsonResponse(200, { csrfToken: 'new' }))
      .mockResolvedValueOnce(jsonResponse(201, { id: 1 }))

    await expect(apiFetch('/issues/1/flag/', { method: 'POST', body: {} })).resolves.toEqual({ id: 1 })
    expect(calls()[3].headers.get('X-CSRFToken')).toBe('new')
  })

  it('throws an ApiError with the response body', async () => {
    fetchMock.mockResolvedValueOnce(jsonResponse(404, { detail: 'Issue not found.' }))

    const error = await apiFetch('/issues/999/').catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 404, message: 'Issue not found.', data: { detail: 'Issue not found.' } })
  })

  it('retries a GET request that cannot connect', async () => {
    vi.useFakeTimers()
    fetchMock
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse(200, { count: 3 }))

    const result = apiFetch('/issues/')
    await vi.runAllTimersAsync()

    await expect(result).resolves.toEqual({ count: 3 })
    expect(fetchMock).toHaveBeenCalledTimes(3)
    vi.useRealTimers()
  })

  it('gives up on a GET request after two retries', async () => {
    vi.useFakeTimers()
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    const result = apiFetch('/issues/')
    const assertion = expect(result).rejects.toBeInstanceOf(TypeError)
    await vi.runAllTimersAsync()

    await assertion
    expect(fetchMock).toHaveBeenCalledTimes(3)
    vi.useRealTimers()
  })

  it('never retries a request that changes data', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { csrfToken: 'token-1' }))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))

    await expect(apiFetch('/issues/', { method: 'POST', body: {} })).rejects.toBeInstanceOf(TypeError)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('does not retry a cancelled request', async () => {
    fetchMock.mockRejectedValueOnce(new DOMException('Aborted', 'AbortError'))

    await expect(apiFetch('/issues/')).rejects.toMatchObject({ name: 'AbortError' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('returns undefined for empty responses', async () => {
    fetchMock
      .mockResolvedValueOnce(jsonResponse(200, { csrfToken: 'token-1' }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))

    await expect(apiFetch('/issues/1/unvote/', { method: 'DELETE' })).resolves.toBeUndefined()
  })
})
