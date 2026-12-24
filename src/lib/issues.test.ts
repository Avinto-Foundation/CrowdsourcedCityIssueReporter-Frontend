import { describe, expect, it } from 'vitest'

import { mockApi, page } from '../test/mockApi'
import {
  countCategoryIssues,
  countIssues,
  countIssuesInStatuses,
  countMunicipalities,
  issueImageUrl,
  listCategories,
  listDistricts,
  listIssueImages,
  listIssues,
} from './issues'

function requested(fetchMock: ReturnType<typeof mockApi>) {
  return fetchMock.mock.calls.map(([input]) => {
    const url = new URL(String(input), 'http://localhost')

    return `${url.pathname}${url.search}`
  })
}

describe('issue API calls', () => {
  it('lists issues with filters', async () => {
    const fetchMock = mockApi(() => page([]))

    await listIssues({ status: 'In Progress', district: 4, search: '' })

    expect(requested(fetchMock)).toEqual(['/api/issues/?status=In+Progress&district=4'])
  })

  it('counts issues from the list total', async () => {
    mockApi(() => page([], 42))

    await expect(countIssues()).resolves.toBe(42)
  })

  it('adds up the counts for several statuses', async () => {
    const fetchMock = mockApi((url) => page([], url.searchParams.get('status') === 'Resolved' ? 5 : 2))

    await expect(countIssuesInStatuses(['Resolved', 'Closed'])).resolves.toBe(7)
    expect(requested(fetchMock)).toEqual(['/api/issues/?status=Resolved', '/api/issues/?status=Closed'])
  })

  it("counts a category's reports and those being worked on", async () => {
    const counts: Record<string, number> = { Assigned: 1, 'In Progress': 2 }
    const fetchMock = mockApi((url) => {
      const status = url.searchParams.get('status')
      return page([], status ? counts[status] : 6)
    })

    await expect(countCategoryIssues(3)).resolves.toEqual({ total: 6, inProgress: 3 })
    expect(requested(fetchMock)).toEqual([
      '/api/issues/?category=3',
      '/api/issues/?category=3&status=Assigned',
      '/api/issues/?category=3&status=In+Progress',
    ])
  })

  it('lists the photos of an issue and builds their image URLs', async () => {
    const fetchMock = mockApi(() => page([]))

    await listIssueImages(7)

    expect(requested(fetchMock)).toEqual(['/api/issues/7/images/'])
    expect(issueImageUrl(3)).toBe('/api/issues/images/3/')
  })

  it('lists categories and districts and counts municipalities', async () => {
    const fetchMock = mockApi(() => page([], 21))

    await listCategories()
    await listDistricts()
    await expect(countMunicipalities()).resolves.toBe(21)

    expect(requested(fetchMock)).toEqual(['/api/categories/', '/api/geography/districts/', '/api/geography/municipalities/'])
  })
})
