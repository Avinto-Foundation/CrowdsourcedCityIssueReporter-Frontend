import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { IssueMapProps } from '../components/map/IssueMap'
import i18n from '../i18n'
import type { Heatmap, MapIssue } from '../lib/map'
import { guestAuth, jsonResponse, mockApi, page } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

// Leaflet needs a real browser, so the map shows what it was given instead.
vi.mock('../components/map/IssueMap', () => ({
  IssueMap: ({ view, places, heatmap, spread }: IssueMapProps) => (
    <ul aria-label="Map stand-in" data-view={view} data-spread={spread}>
      {places.map((place) => (
        <li key={`${place.latitude},${place.longitude}`}>{`place ${place.latitude},${place.longitude}: ${place.issues.length} ${place.open ? 'open' : 'done'}`}</li>
      ))}
      {heatmap?.points.map((cell) => <li key={`${cell.latitude},${cell.longitude}`}>{`cell ${cell.latitude},${cell.longitude}: ${cell.count}`}</li>)}
    </ul>
  ),
}))

function mapIssue(id: number, latitude: number, longitude: number, status: MapIssue['status'] = 'Submitted'): MapIssue {
  return {
    id, title: `Report ${id}`, status, priority: 'Medium', latitude, longitude, created_at: '2026-12-12T06:00:00Z',
    category: { id: 8, name_en: 'Roads and Footpaths', name_ne: 'सडक र पैदलमार्ग' },
  }
}

const ISSUES = [mapIssue(1, 27.71, 85.32), mapIssue(2, 27.71, 85.32, 'Resolved'), mapIssue(3, 27.68, 85.31, 'Closed')]
const HEATMAP: Heatmap = { precision: 2, total_issues: 3, max_count: 2, points: [{ latitude: 27.71, longitude: 85.32, count: 2 }, { latitude: 27.68, longitude: 85.31, count: 1 }] }

function mockBackend(overrides: { map?: () => unknown } = {}) {
  return mockApi((url) => {
    const auth = guestAuth(url)
    if (auth !== undefined) return auth
    if (url.pathname === '/api/issues/map/') return overrides.map ? overrides.map() : page(ISSUES)
    if (url.pathname === '/api/issues/heatmap/') return HEATMAP
    if (url.pathname === '/api/categories/') return page([{ id: 8, category_name_en: 'Roads and Footpaths', category_name_ne: 'सडक र पैदलमार्ग' }])
    if (url.pathname === '/api/geography/districts/') return page([{ id: 1, district_name: 'Kathmandu', district_name_ne: 'काठमाडौं' }])
    return page([])
  })
}

function requests(fetchMock: ReturnType<typeof mockApi>, path: string) {
  return fetchMock.mock.calls.map(([input]) => new URL(String(input), 'http://localhost')).filter((url) => url.pathname === path)
}

describe('Map page', () => {
  it('leaves out places when every report has its own', async () => {
    mockBackend({ map: () => page([mapIssue(1, 27.71, 85.32), mapIssue(3, 27.68, 85.31)]) })
    renderApp('/map')

    expect(await screen.findByText('2 reports on the map')).toBeInTheDocument()
  })

  it('shows reports grouped by place with a summary', async () => {
    const fetchMock = mockBackend()
    renderApp('/map')

    expect(await screen.findByRole('heading', { level: 1, name: 'Explore the map' })).toBeInTheDocument()
    expect(await screen.findByText('3 reports on the map, at 2 places')).toBeInTheDocument()
    const map = screen.getByRole('list', { name: 'Map stand-in' })
    expect(within(map).getByText('place 27.71,85.32: 2 open')).toBeInTheDocument()
    expect(within(map).getByText('place 27.68,85.31: 1 done')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Markers' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText("Locations are approximate, to about 1 km, to protect residents' privacy.")).toBeInTheDocument()
    expect(requests(fetchMock, '/api/issues/map/')[0].searchParams.get('page_size')).toBe('500')
  })

  it('loads every page of reports', async () => {
    let calls = 0
    mockBackend({
      map: () => {
        calls += 1
        return calls === 1 ? { count: 3, next: 'http://localhost/api/issues/map/?page=2', previous: null, results: ISSUES.slice(0, 2) } : page(ISSUES.slice(2), 3)
      },
    })
    renderApp('/map')

    expect(await screen.findByText('3 reports on the map, at 2 places')).toBeInTheDocument()
    expect(calls).toBe(2)
  })

  it('switches to the heatmap and keeps the choice in the address', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend()
    renderApp('/map')

    await user.click(await screen.findByRole('button', { name: 'Heatmap' }))

    expect(await screen.findByText('3 reports on the map')).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Map stand-in' })).toHaveAttribute('data-view', 'heatmap')
    expect(screen.getByText('cell 27.71,85.32: 2')).toBeInTheDocument()
    expect(screen.getByText('Fewer reports')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Heatmap' })).toHaveAttribute('aria-pressed', 'true')
    expect(requests(fetchMock, '/api/issues/heatmap/')).toHaveLength(1)
  })

  it('opens the heatmap straight from the address', async () => {
    mockBackend()
    renderApp('/map?view=heatmap')

    expect(await screen.findByText('3 reports on the map')).toBeInTheDocument()
  })

  it('names the busiest areas with their reports', async () => {
    mockBackend()
    renderApp('/map?view=heatmap')

    const section = (await screen.findByRole('heading', { name: 'Busiest areas' })).closest('section') as HTMLElement
    const [first, second] = within(section).getAllByRole('listitem')
    expect(within(first).getByText('2 reports')).toBeInTheDocument()
    expect(within(first).getByRole('link', { name: 'Report 1' })).toHaveAttribute('href', '/issues/1')
    expect(within(first).getByRole('link', { name: 'Report 2' })).toBeInTheDocument()
    expect(within(second).getByText('1 report')).toBeInTheDocument()
    expect(within(second).getByRole('link', { name: 'Report 3' })).toBeInTheDocument()
  })

  it('widens or narrows the glow with the spread control', async () => {
    mockBackend()
    renderApp('/map?view=heatmap')

    const slider = await screen.findByRole('slider', { name: 'Spread' })
    expect(slider).toHaveAttribute('aria-valuetext', 'Medium')
    expect(screen.getByRole('list', { name: 'Map stand-in' })).toHaveAttribute('data-spread', '2')
    fireEvent.change(slider, { target: { value: '4' } })
    expect(slider).toHaveAttribute('aria-valuetext', 'Widest')
    expect(screen.getByRole('list', { name: 'Map stand-in' })).toHaveAttribute('data-spread', '4')
  })

  it('shows no spread control or busiest areas with markers', async () => {
    mockBackend()
    renderApp('/map')

    await screen.findByText('3 reports on the map, at 2 places')
    expect(screen.queryByRole('slider', { name: 'Spread' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Busiest areas' })).not.toBeInTheDocument()
  })

  it('filters the map and offers the same reports as a list', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend()
    renderApp('/map')

    await screen.findByText('3 reports on the map, at 2 places')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Status' }), 'Resolved')
    await user.selectOptions(await screen.findByRole('combobox', { name: 'Category' }), '8')

    await waitFor(() => {
      const last = requests(fetchMock, '/api/issues/map/').at(-1)!
      expect(last.searchParams.get('status')).toBe('Resolved')
      expect(last.searchParams.get('category')).toBe('8')
    })
    expect(screen.getByRole('link', { name: 'See these reports as a list' })).toHaveAttribute('href', '/issues?category=8&status=Resolved')
  })

  it('says when nothing matches', async () => {
    mockBackend({ map: () => page([]) })
    renderApp('/map')

    expect(await screen.findByText('No reports match these filters.')).toBeInTheDocument()
  })

  it('says when the map cannot be loaded', async () => {
    mockBackend({ map: () => jsonResponse(500, { detail: 'Server error.' }) })
    renderApp('/map')

    expect(await screen.findByText('The map could not be loaded. Please try again later.')).toBeInTheDocument()
  })

  it('is shown in Nepali', async () => {
    await i18n.changeLanguage('ne')
    mockBackend()
    renderApp('/map')

    expect(await screen.findByRole('heading', { level: 1, name: 'नक्सा हेर्नुहोस्' })).toBeInTheDocument()
    expect(await screen.findByText('नक्सामा २ स्थानमा ३ रिपोर्ट')).toBeInTheDocument()
  })
})
