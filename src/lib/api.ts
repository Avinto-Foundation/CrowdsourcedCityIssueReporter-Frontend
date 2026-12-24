/**
 * Client for the Civic Valley backend.
 *
 * The backend keeps the login in HTTP-only cookies, so every request is
 * sent with credentials. Requests that change data also need the CSRF
 * token from GET /auth/csrf/ in the X-CSRFToken header.
 */

export const API_BASE_URL = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '')

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

// Login, refresh and CSRF requests must not trigger a token refresh.
const NO_REFRESH_PATHS = ['/auth/login/', '/auth/refresh/', '/auth/csrf/', '/auth/logout/']

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface ApiRequestOptions {
  method?: HttpMethod
  body?: unknown
  query?: Record<string, string | number | boolean | null | undefined>
  signal?: AbortSignal
}

export class ApiError extends Error {
  readonly status: number
  readonly data: unknown

  constructor(status: number, data: unknown) {
    super(getErrorMessage(data) ?? `Request failed with status ${status}.`)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

function getErrorMessage(data: unknown): string | null {
  if (data && typeof data === 'object' && 'detail' in data) {
    const detail = (data as { detail: unknown }).detail

    if (typeof detail === 'string') {
      return detail
    }
  }

  return null
}

// GET requests that fail to connect are retried after these delays (ms).
// The Django development server refuses connections beyond a short queue
// when a page sends many requests at once.
const NETWORK_RETRY_DELAYS = [300, 800]

let csrfToken: string | null = null
let refreshPromise: Promise<boolean> | null = null

/** Forget the cached CSRF token, for example after logging out. */
export function resetCsrfToken(): void {
  csrfToken = null
}

export function buildUrl(path: string, query?: ApiRequestOptions['query']): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const params = new URLSearchParams()

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') {
      params.append(key, String(value))
    }
  }

  const queryString = params.toString()

  return `${API_BASE_URL}${normalizedPath}${queryString ? `?${queryString}` : ''}`
}

async function readBody(response: Response): Promise<unknown> {
  if (response.status === 204) {
    return undefined
  }

  const contentType = response.headers.get('Content-Type') ?? ''

  if (contentType.includes('application/json')) {
    return response.json()
  }

  const text = await response.text()

  return text || undefined
}

async function getCsrfToken(): Promise<string> {
  if (csrfToken) {
    return csrfToken
  }

  const response = await fetch(buildUrl('/auth/csrf/'), { credentials: 'include' })
  const data = (await readBody(response)) as { csrfToken?: string } | undefined

  if (!response.ok || !data?.csrfToken) {
    throw new ApiError(response.status, data)
  }

  csrfToken = data.csrfToken

  return csrfToken
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError'
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function send(path: string, options: ApiRequestOptions): Promise<Response> {
  const method = options.method ?? 'GET'

  for (let attempt = 0; ; attempt += 1) {
    try {
      return await sendOnce(path, options)
    } catch (error) {
      // Only GET is safe to repeat: a failed POST may still have reached the server.
      const canRetry = method === 'GET' && !isAbortError(error) && !options.signal?.aborted
      if (!canRetry || attempt >= NETWORK_RETRY_DELAYS.length) {
        throw error
      }
      await wait(NETWORK_RETRY_DELAYS[attempt])
    }
  }
}

async function sendOnce(path: string, options: ApiRequestOptions): Promise<Response> {
  const method = options.method ?? 'GET'
  const headers = new Headers({ Accept: 'application/json' })
  let body: BodyInit | undefined

  if (options.body instanceof FormData) {
    body = options.body
  } else if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
    body = JSON.stringify(options.body)
  }

  if (UNSAFE_METHODS.has(method)) {
    headers.set('X-CSRFToken', await getCsrfToken())
  }

  return fetch(buildUrl(path, options.query), {
    method,
    headers,
    body,
    credentials: 'include',
    signal: options.signal,
  })
}

/** Ask the backend for a new access cookie. Concurrent callers share one request. */
export function refreshSession(): Promise<boolean> {
  refreshPromise ??= send('/auth/refresh/', { method: 'POST' })
    .then((response) => response.ok)
    .catch(() => false)
    .finally(() => {
      refreshPromise = null
    })

  return refreshPromise
}

function isCsrfFailure(status: number, data: unknown): boolean {
  return status === 403 && (getErrorMessage(data) ?? '').startsWith('CSRF Failed')
}

/**
 * Send a request to the API and return the parsed response body.
 *
 * - An expired access cookie is refreshed once and the request retried.
 * - A stale CSRF token is fetched again and the request retried once.
 * - GET requests that cannot connect are retried twice.
 * - Error responses throw an ApiError with the status and body.
 */
export async function apiFetch<T = unknown>(path: string, options: ApiRequestOptions = {}): Promise<T> {
  let response = await send(path, options)
  let data = await readBody(response)

  if (isCsrfFailure(response.status, data)) {
    resetCsrfToken()
    response = await send(path, options)
    data = await readBody(response)
  }

  const canRefresh = !NO_REFRESH_PATHS.some((noRefreshPath) => path.startsWith(noRefreshPath))

  if (response.status === 401 && canRefresh && (await refreshSession())) {
    response = await send(path, options)
    data = await readBody(response)
  }

  if (!response.ok) {
    throw new ApiError(response.status, data)
  }

  return data as T
}
