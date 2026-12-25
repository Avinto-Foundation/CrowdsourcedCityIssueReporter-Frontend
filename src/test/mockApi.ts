import { vi } from 'vitest'

import type { AuthUser } from '../lib/auth'
import type { StaffIssue } from '../lib/staff'
import type { Paginated, PublicIssue, PublicIssueDetail } from '../lib/types'

/** What a mocked endpoint returns: a JSON body, or a full Response. */
export type MockResult = unknown | Response

/** A request as the handler sees it. */
export interface MockRequest {
  method: string
  /** The parsed JSON body, if any. */
  body: unknown
  headers: Headers
}

/**
 * Replace fetch with a handler that receives each request URL and its
 * method and body. Plain values are returned as JSON with status 200.
 * Returns the mock so tests can inspect the calls.
 */
export function mockApi(handler: (url: URL, request: MockRequest) => MockResult) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const request: MockRequest = {
      method: init?.method ?? 'GET',
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      headers: new Headers(init?.headers),
    }
    const result = handler(new URL(String(input), 'http://localhost'), request)

    if (result instanceof Response) {
      return result
    }

    return new Response(JSON.stringify(result), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })
  })

  vi.stubGlobal('fetch', fetchMock)

  return fetchMock
}

/** Wrap results in the backend's pagination envelope. */
export function page<T>(results: T[], count = results.length): Paginated<T> {
  return { count, next: null, previous: null, results }
}

/** A JSON response with the given status. */
export function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/**
 * Answers for the account endpoints every page touches: a CSRF token, and
 * 401 for the profile and token refresh (a guest). Returns undefined for
 * other paths so callers can handle them.
 */
export function guestAuth(url: URL): MockResult | undefined {
  if (url.pathname === '/api/auth/csrf/') return { csrfToken: 'test-csrf-token' }
  if (url.pathname === '/api/auth/profile/') return jsonResponse(401, { detail: 'Authentication credentials were not provided.' })
  if (url.pathname === '/api/auth/refresh/') return jsonResponse(401, { detail: 'Refresh token not found.' })
  return undefined
}

/** An API with a guest visitor that answers every list request with an empty page. */
export function mockEmptyApi() {
  return mockApi((url) => guestAuth(url) ?? page([]))
}

/** A logged-in user with sensible defaults. */
export function makeUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: 7,
    username: 'sita',
    full_name: 'Sita Shrestha',
    email: 'sita@example.com',
    role: 'Registered User',
    preferred_language: 'en',
    ...overrides,
  }
}

/** A public issue with sensible defaults. */
export function makeIssue(overrides: Partial<PublicIssue> = {}): PublicIssue {
  return {
    id: 1,
    category: 1,
    category_details: { id: 1, name_en: 'Road Damage', name_ne: 'सडक क्षति' },
    ward: 10,
    ward_details: {
      id: 10,
      ward_number: 10,
      municipality: 1,
      municipality_name: 'Kathmandu Metropolitan City',
      municipality_name_ne: 'काठमाडौं महानगरपालिका',
      district: 1,
      district_name: 'Kathmandu',
      district_name_ne: 'काठमाडौं',
    },
    title: 'Damaged road near New Baneshwor',
    description: 'A large pothole.',
    latitude: 27.69,
    longitude: 85.34,
    status: 'In Progress',
    priority: 'Medium',
    upvote_count: 0,
    downvote_count: 0,
    created_at: '2026-12-12T06:00:00Z',
    updated_at: '2026-12-12T06:00:00Z',
    ...overrides,
  }
}

/** A public issue as the detail endpoint returns it, for a visitor with no relationship to it. */
export function makeIssueDetail(overrides: Partial<PublicIssueDetail> = {}): PublicIssueDetail {
  return {
    ...makeIssue(),
    user_vote: null,
    is_subscribed: false,
    has_flagged: false,
    is_reporter: false,
    is_hidden: false,
    reopen_deadline: null,
    has_pending_reopen_request: false,
    has_given_feedback: false,
    ...overrides,
  }
}

/** A report as staff see it, with its reporter and assignee. */
export function makeStaffIssue(overrides: Partial<StaffIssue> = {}): StaffIssue {
  return {
    ...makeIssue({ status: 'Assigned' }),
    // Sent as decimal text by the backend.
    latitude: '27.717213',
    longitude: '85.324087',
    is_hidden: false,
    reporter: { id: 3, full_name: 'Ram Thapa', email: 'ram@example.com' },
    assigned_to: 20,
    assigned_to_details: { id: 20, full_name: 'Hari Staff', role: 'Municipality Staff' },
    ...overrides,
  }
}
