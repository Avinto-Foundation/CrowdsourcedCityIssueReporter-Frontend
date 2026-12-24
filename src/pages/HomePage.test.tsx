import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'

import { PreferencesProvider } from '../lib/preferences'
import type { IssueStatus } from '../lib/types'
import { makeIssue, mockApi, page } from '../test/mockApi'
import { HomePage } from './HomePage'
import { CalendarToggle, LanguageToggle } from '../components/layout/PreferenceToggles'

const STATUS_COUNTS: Partial<Record<IssueStatus, number>> = { Resolved: 2, Closed: 1, Assigned: 1, 'In Progress': 2 }

const recentIssues = [
  makeIssue({ id: 1, title: 'Damaged road near New Baneshwor', status: 'In Progress' }),
  makeIssue({ id: 2, title: 'Waste in Lalitpur', status: 'Submitted', created_at: '2026-12-10T06:00:00Z' }),
]

/** A backend with a few issues, one photo, three districts and two categories. */
function mockBackend() {
  return mockApi((url) => {
    const path = url.pathname
    const params = url.searchParams

    if (path === '/api/issues/') {
      if (params.has('status')) return page([], STATUS_COUNTS[params.get('status') as IssueStatus] ?? 0)
      return page(recentIssues, 9)
    }
    if (path === '/api/issues/1/images/') {
      return page([{ id: 30, issue: 1, uploaded_by: 4, file_name: 'road.jpg', content_type: 'image/jpeg', image_type: 'Reporter', uploaded_at: '2026-12-12T06:00:00Z' }])
    }
    if (path.endsWith('/images/')) return page([])
    if (path === '/api/geography/municipalities/') return page([], 21)
    if (path === '/api/geography/districts/') {
      return page([
        { id: 1, district_name: 'Kathmandu', district_name_ne: 'काठमाडौं' },
        { id: 4, district_name: 'Lalitpur', district_name_ne: 'ललितपुर' },
        { id: 5, district_name: 'Bhaktapur', district_name_ne: 'भक्तपुर' },
      ])
    }
    if (path === '/api/categories/') {
      return page([
        { id: 1, category_name_en: 'Road Damage', category_name_ne: 'सडक क्षति', description_en: 'Damaged roads and potholes', description_ne: 'क्षतिग्रस्त सडक', is_active: true, created_at: '2026-11-24T08:39:48Z' },
        { id: 2, category_name_en: 'Water Supply', category_name_ne: 'खानेपानी', description_en: 'Leaking pipes', description_ne: 'चुहिने पाइप', is_active: true, created_at: '2026-11-24T08:39:48Z' },
      ])
    }
    return new Response('{}', { status: 404 })
  })
}

function renderHome() {
  return render(
    <MemoryRouter>
      <PreferencesProvider>
        <LanguageToggle />
        <CalendarToggle />
        <HomePage />
      </PreferencesProvider>
    </MemoryRouter>,
  )
}

function stat(label: string) {
  return screen.getByText(label).closest('div')!.parentElement!
}

describe('HomePage', () => {
  it('shows the hero with the three districts and both main actions', () => {
    mockBackend()
    renderHome()

    expect(screen.getByRole('heading', { level: 1, name: 'Together for a Better Kathmandu Valley.' })).toBeInTheDocument()
    const districts = screen.getByRole('list', { name: 'Supported districts' })
    expect(within(districts).getAllByRole('listitem').map((item) => item.textContent)).toEqual(['Kathmandu', 'Lalitpur', 'Bhaktapur'])
    expect(screen.queryByText('मिलेर बनाऔं राम्रो काठमाडौं उपत्यका।')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Report an Issue' })).toHaveAttribute('href', '/report')
    expect(screen.getByRole('link', { name: 'Explore Reported Issues' })).toHaveAttribute('href', '/issues')
  })

  it('describes the valley illustration for screen readers', () => {
    mockBackend()
    renderHome()

    expect(screen.getByRole('img', { name: /^Illustration of the Kathmandu Valley/ })).toBeInTheDocument()
  })

  it('shows live figures from the backend', async () => {
    mockBackend()
    renderHome()

    expect(await within(stat('Total Issues Reported')).findByText('9')).toBeInTheDocument()
    expect(within(stat('Issues Resolved')).getByText('3')).toBeInTheDocument()
    expect(within(stat('Issues In Progress')).getByText('3')).toBeInTheDocument()
    expect(within(stat('Municipalities Covered')).getByText('21')).toBeInTheDocument()
  })

  it('shows the latest reports with status, location, date and photo', async () => {
    mockBackend()
    renderHome()

    const card = (await screen.findByRole('heading', { name: 'Damaged road near New Baneshwor' })).closest('a')!
    expect(card).toHaveAttribute('href', '/issues/1')
    expect(within(card).getByText('In Progress')).toBeInTheDocument()
    expect(within(card).getByText('Kathmandu · Kathmandu Metropolitan City')).toBeInTheDocument()
    expect(within(card).getByText('Ward 10')).toBeInTheDocument()
    expect(within(card).getByText('26 Mangsir 2083')).toBeInTheDocument()
    expect(await within(card).findByRole('img')).toHaveAttribute('src', '/api/issues/images/30/')

    const second = screen.getByRole('heading', { name: 'Waste in Lalitpur' }).closest('a')!
    expect(await within(second).findByText('No photo yet')).toBeInTheDocument()
  })

  it('has a card for each district linking to its issues', async () => {
    mockBackend()
    renderHome()

    const card = (name: string) => screen.getByRole('heading', { level: 3, name }).closest('a')!

    await waitFor(() => expect(card('Lalitpur')).toHaveAttribute('href', '/issues?district=4'))
    expect(card('Kathmandu')).toHaveAttribute('href', '/issues?district=1')
    expect(card('Bhaktapur')).toHaveAttribute('href', '/issues?district=5')
    expect(within(card('Lalitpur')).getByText('Patan neighbourhoods, stone spouts, and southern valley wards.')).toBeInTheDocument()
    expect(within(card('Lalitpur')).getByRole('img')).toHaveAccessibleName('Patan Museum and temples beside a stone pond in Patan Durbar Square, Lalitpur')
    expect(screen.getByRole('heading', { name: 'One valley. Three districts. One community.' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Explore All Issues' })).toHaveAttribute('href', '/issues')
  })

  it('lists the categories from the backend', async () => {
    mockBackend()
    renderHome()

    const category = (await screen.findByRole('heading', { name: 'Water Supply' })).closest('a')!
    expect(category).toHaveAttribute('href', '/issues?category=2')
    expect(within(category).getByText('Leaking pipes')).toBeInTheDocument()
  })

  it('switches everything to Nepali with Nepali digits and BS dates', async () => {
    mockBackend()
    renderHome()

    await userEvent.click(screen.getByRole('button', { name: 'नेपाली' }))

    expect(screen.getByRole('heading', { level: 1, name: 'मिलेर बनाऔं राम्रो काठमाडौं उपत्यका।' })).toBeInTheDocument()
    expect(await within(stat('समेटिएका नगरपालिका')).findByText('२१')).toBeInTheDocument()
    const card = (await screen.findByRole('heading', { name: 'Damaged road near New Baneshwor' })).closest('a')!
    expect(within(card).getByText('काम भइरहेको')).toBeInTheDocument()
    expect(within(card).getByText('वडा नं. १०')).toBeInTheDocument()
    expect(within(card).getByText('२६ मंसिर २०८३')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'खानेपानी' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'एक उपत्यका। तीन जिल्ला। एक समुदाय।' })).toBeInTheDocument()
  })

  it('shows AD dates when the calendar is switched', async () => {
    mockBackend()
    renderHome()

    await userEvent.click(screen.getByRole('button', { name: 'AD' }))

    const card = (await screen.findByRole('heading', { name: 'Damaged road near New Baneshwor' })).closest('a')!
    expect(within(card).getByText('12 Dec 2026')).toBeInTheDocument()
  })

  it('invites the first report when there are no issues', async () => {
    mockApi(() => page([]))
    renderHome()

    expect(await screen.findByText('No issues have been reported yet.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Be the first to report one' })).toHaveAttribute('href', '/report')
    expect(await screen.findByText('No categories have been set up yet.')).toBeInTheDocument()
  })

  it('explains when the backend cannot be reached', async () => {
    mockApi(() => new Response('{"detail":"Server error."}', { status: 500, headers: { 'Content-Type': 'application/json' } }))
    renderHome()

    expect(await screen.findByText('The figures are not available right now. Please try again later.')).toBeInTheDocument()
    expect(await screen.findByText('Recent reports could not be loaded. Please try again later.')).toBeInTheDocument()
    expect(await screen.findByText('Categories could not be loaded. Please try again later.')).toBeInTheDocument()
    expect(within(stat('Total Issues Reported')).getByText('—')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 3, name: 'Kathmandu' }).closest('a')).toHaveAttribute('href', '/issues')
  })
})
