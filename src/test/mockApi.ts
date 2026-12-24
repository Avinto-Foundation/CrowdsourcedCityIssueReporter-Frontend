import { vi } from 'vitest'

import type { Paginated, PublicIssue } from '../lib/types'

/** What a mocked endpoint returns: a JSON body, or a full Response. */
export type MockResult = unknown | Response

/**
 * Replace fetch with a handler that receives each request URL. Plain values
 * are returned as JSON with status 200. Returns the mock so tests can
 * inspect the calls.
 */
export function mockApi(handler: (url: URL) => MockResult) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const result = handler(new URL(String(input), 'http://localhost'))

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

/** An API that answers every list request with an empty page. */
export function mockEmptyApi() {
  return mockApi(() => page([]))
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
