import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import i18n from '../i18n'
import type { Paginated, PublicIssue } from '../lib/types'
import { guestAuth, jsonResponse, makeIssue, mockApi, page, type MockResult } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

const issues = [
  makeIssue({ id: 1, title: 'Damaged road near New Baneshwor' }),
  makeIssue({ id: 2, title: 'Overflowing waste in Patan', status: 'Submitted' }),
]

/**
 * A backend with two districts, a municipality with two wards and two
 * categories. `list` answers the issue list; by default 23 issues, 10 a page.
 */
function mockBackend(list: (params: URLSearchParams) => MockResult = () => ({ ...page(issues, 23), next: 'next' })) {
  return mockApi((url) => {
    const auth = guestAuth(url)
    if (auth) return auth
    const path = url.pathname
    const params = url.searchParams

    if (path === '/api/issues/') return list(params)
    if (path.endsWith('/images/')) return page([])
    if (path === '/api/categories/') {
      return page([
        { id: 1, category_name_en: 'Road Damage', category_name_ne: 'सडक क्षति', description_en: '', description_ne: '', is_active: true, created_at: '2026-11-24T08:39:48Z' },
        { id: 2, category_name_en: 'Water Supply', category_name_ne: 'खानेपानी', description_en: '', description_ne: '', is_active: true, created_at: '2026-11-24T08:39:48Z' },
      ])
    }
    if (path === '/api/geography/districts/') {
      return page([
        { id: 1, district_name: 'Kathmandu', district_name_ne: 'काठमाडौं' },
        { id: 4, district_name: 'Lalitpur', district_name_ne: 'ललितपुर' },
      ])
    }
    if (path === '/api/geography/municipalities/') {
      if (params.get('district_id') !== '4') return page([])
      return page([{ id: 40, district: 4, district_name: 'Lalitpur', district_name_ne: 'ललितपुर', municipality_name: 'Lalitpur Metropolitan City', municipality_name_ne: 'ललितपुर महानगरपालिका' }])
    }
    if (path === '/api/geography/wards/' && params.get('municipality_id') === '40') {
      return page([1, 2].map((number) => ({
        id: 400 + number, ward_number: number, municipality: 40, municipality_name: 'Lalitpur Metropolitan City',
        municipality_name_ne: 'ललितपुर महानगरपालिका', district: 4, district_name: 'Lalitpur', district_name_ne: 'ललितपुर',
      })))
    }
    return jsonResponse(404, { detail: 'Not found.' })
  })
}

/** The query of every issue list request, in order. */
function listQueries(fetchMock: ReturnType<typeof mockApi>): string[] {
  return fetchMock.mock.calls
    .map(([input]) => new URL(String(input), 'http://localhost'))
    .filter((url) => url.pathname === '/api/issues/')
    .map((url) => url.searchParams.toString())
}

async function waitForResults() {
  return screen.findByRole('heading', { level: 2, name: /reports?$/ })
}

describe('IssuesPage', () => {
  it('lists the reports with their count and links to the next page', async () => {
    const fetchMock = mockBackend()
    renderApp('/issues')

    expect(await waitForResults()).toHaveTextContent('23 reports')
    expect(screen.getByRole('link', { name: /Damaged road near New Baneshwor/ })).toHaveAttribute('href', '/issues/1')
    expect(screen.getByRole('link', { name: /Overflowing waste in Patan/ })).toHaveAttribute('href', '/issues/2')

    const pages = screen.getByRole('navigation', { name: 'Pages' })
    expect(within(pages).getByText('Page 1 of 3')).toBeInTheDocument()
    expect(within(pages).queryByRole('link', { name: 'Previous' })).not.toBeInTheDocument()
    expect(within(pages).getByRole('link', { name: 'Next' })).toHaveAttribute('href', '/issues?page=2')
    expect(listQueries(fetchMock)).toEqual([''])
  })

  it('loads the page and filters given in the address', async () => {
    const fetchMock = mockBackend()
    renderApp('/issues?category=2&status=Resolved&sort=oldest&page=2')

    await waitForResults()
    expect(listQueries(fetchMock)).toEqual(['page=2&status=Resolved&category=2&sort=oldest'])
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('Resolved')
    expect(screen.getByRole('combobox', { name: 'Sort by' })).toHaveValue('oldest')
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Category' })).toHaveValue('2'))

    const pages = screen.getByRole('navigation', { name: 'Pages' })
    expect(within(pages).getByRole('link', { name: 'Previous' })).toHaveAttribute('href', '/issues?category=2&status=Resolved&sort=oldest')
    expect(within(pages).getByRole('link', { name: 'Next' })).toHaveAttribute('href', '/issues?category=2&status=Resolved&sort=oldest&page=3')
  })

  it('ignores filter values the backend would reject', async () => {
    const fetchMock = mockBackend()
    renderApp('/issues?status=Bogus&category=abc&sort=priority&page=0')

    await waitForResults()
    expect(listQueries(fetchMock)).toEqual([''])
  })

  it('applies a filter straight away and goes back to the first page', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend()
    renderApp('/issues?page=2')
    await waitForResults()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'In Progress')

    await waitFor(() => expect(listQueries(fetchMock).at(-1)).toBe('status=In+Progress'))
  })

  it('narrows places from district to municipality to ward', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend()
    renderApp('/issues')
    await waitForResults()

    const municipality = screen.getByRole('combobox', { name: 'Municipality' })
    const ward = screen.getByRole('combobox', { name: 'Ward' })
    expect(municipality).toBeDisabled()
    expect(ward).toBeDisabled()

    await user.selectOptions(await screen.findByRole('combobox', { name: 'District' }), await screen.findByRole('option', { name: 'Lalitpur' }))
    await user.selectOptions(municipality, await screen.findByRole('option', { name: 'Lalitpur Metropolitan City' }))
    await user.selectOptions(ward, await screen.findByRole('option', { name: 'Ward 2' }))
    await waitFor(() => expect(listQueries(fetchMock).at(-1)).toBe('district=4&municipality=40&ward=402'))

    // Choosing another district clears the municipality and ward.
    await user.selectOptions(screen.getByRole('combobox', { name: 'District' }), 'Kathmandu')
    await waitFor(() => expect(listQueries(fetchMock).at(-1)).toBe('district=1'))
    expect(screen.getByRole('combobox', { name: 'Ward' })).toBeDisabled()
  })

  it('searches when the search is submitted', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend()
    renderApp('/issues')
    await waitForResults()

    await user.type(screen.getByRole('searchbox', { name: 'Search reports' }), '  pothole  ')
    expect(listQueries(fetchMock)).toEqual([''])
    await user.click(screen.getByRole('button', { name: 'Search' }))

    await waitFor(() => expect(listQueries(fetchMock).at(-1)).toBe('search=pothole'))
  })

  it('offers to clear the filters when nothing matches', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend((params) => (params.has('search') ? page<PublicIssue>([], 0) : page(issues)))
    renderApp('/issues?search=nothing&status=Closed')

    expect(await screen.findByText('No reports match these filters.')).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Search reports' })).toHaveValue('nothing')
    const [clear] = screen.getAllByRole('link', { name: 'Clear filters' })
    await user.click(clear)

    expect(await screen.findByRole('link', { name: /Damaged road/ })).toBeInTheDocument()
    expect(listQueries(fetchMock).at(-1)).toBe('')
    expect(screen.getByRole('searchbox', { name: 'Search reports' })).toHaveValue('')
    expect(screen.getByRole('combobox', { name: 'Status' })).toHaveValue('')
    expect(screen.queryByRole('link', { name: 'Clear filters' })).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Pages' })).not.toBeInTheDocument()
  })

  it('says when nothing has been reported yet', async () => {
    mockBackend(() => page<PublicIssue>([], 0))
    renderApp('/issues')

    expect(await screen.findByText('No issues have been reported yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Report the first one' })).toHaveAttribute('href', '/report')
  })

  it('links back to the first page when the page number is past the end', async () => {
    mockBackend((params) => (params.has('page') ? jsonResponse(404, { detail: 'Invalid page.' }) : page(issues)))
    renderApp('/issues?status=Closed&page=9')

    expect(await screen.findByText('There is no page 9 for these filters.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the first page' })).toHaveAttribute('href', '/issues?status=Closed')
  })

  it('shows an error when the reports cannot be loaded', async () => {
    mockBackend(() => jsonResponse(500, { detail: 'Server error' }))
    renderApp('/issues')

    expect(await screen.findByText('The reports could not be loaded. Please try again later.')).toBeInTheDocument()
  })

  it('shows the page in Nepali with Nepali digits', async () => {
    await i18n.changeLanguage('ne')
    mockBackend(() => ({ ...page(issues, 23) satisfies Paginated<PublicIssue>, next: 'next' }))
    renderApp('/issues')

    expect(await screen.findByRole('heading', { level: 1, name: 'समस्याहरू हेर्नुहोस्' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 2, name: '२३ रिपोर्ट' })).toBeInTheDocument()
    expect(screen.getByText('पृष्ठ १ / ३')).toBeInTheDocument()
  })
})
