import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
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
      if (params.has('category')) {
        // Water Supply (2) has 5 reports: 1 assigned and 2 in progress. Road Damage (1) has none.
        const counts: Record<string, number> = { Assigned: 1, 'In Progress': 2 }
        if (params.get('category') !== '2') return page([], 0)
        return page([], params.has('status') ? (counts[params.get('status')!] ?? 0) : 5)
      }
      if (params.has('status')) return page([], STATUS_COUNTS[params.get('status') as IssueStatus] ?? 0)
      const district = params.get('district')
      if (district === '1') return page([recentIssues[0]], 7)
      if (district === '4') return page([recentIssues[1]], 2)
      if (district === '5') return page([], 0)
      return page(recentIssues, 9)
    }
    if (path === '/api/issues/1/images/') {
      return page([{ id: 30, issue: 1, uploaded_by: 4, file_name: 'road.jpg', content_type: 'image/jpeg', image_type: 'Reporter', uploaded_at: '2026-12-12T06:00:00Z' }])
    }
    if (path.endsWith('/images/')) return page([])
    if (path === '/api/geography/municipalities/') {
      if (params.get('district_id') === '4') {
        // Two pages, to check that every page is loaded.
        if (params.get('page') === '2') return page([municipality(41, 'Godawari Municipality', 'गोदावरी नगरपालिका')])
        return { ...page([municipality(40, 'Lalitpur Metropolitan City', 'ललितपुर महानगरपालिका')], 2), next: 'http://localhost/api/geography/municipalities/?page=2' }
      }
      return page([], 21)
    }
    if (path === '/api/geography/wards/' && params.get('municipality_id') === '40') {
      return page([ward(400, 1), ward(401, 2)])
    }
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

function municipality(id: number, name: string, nameNe: string) {
  return { id, district: 4, district_name: 'Lalitpur', district_name_ne: 'ललितपुर', municipality_name: name, municipality_name_ne: nameNe }
}

function ward(id: number, number: number) {
  return { id, ward_number: number, municipality: 40, municipality_name: 'Lalitpur Metropolitan City', municipality_name_ne: 'ललितपुर महानगरपालिका', district: 4, district_name: 'Lalitpur', district_name_ne: 'ललितपुर' }
}

/** Stands in for the report page, showing the address it was opened with. */
function ReportPageStub() {
  const location = useLocation()
  return <p>Report page {location.search}</p>
}

function renderHome() {
  return render(
    <MemoryRouter>
      <PreferencesProvider>
        <LanguageToggle />
        <CalendarToggle />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/report" element={<ReportPageStub />} />
        </Routes>
      </PreferencesProvider>
    </MemoryRouter>,
  )
}

/** The figure shown beside a label in the row of valley figures. */
function figure(label: string) {
  return screen.getByText(label).closest('div')!
}

/** The register row for a report, found by its title link. */
async function registerRow(title: string) {
  return (await screen.findByRole('link', { name: title })).closest('tr')!
}

describe('HomePage', () => {
  it('shows the hero with a link to browse issues', () => {
    mockBackend()
    renderHome()

    expect(screen.getByRole('heading', { level: 1, name: 'Report what needs fixing in your neighbourhood.' })).toBeInTheDocument()
    expect(screen.queryByText('आफ्नो टोलमा सुधार गर्नुपर्ने कुरा रिपोर्ट गर्नुहोस्।')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Browse all issues' })).toHaveAttribute('href', '/issues')
  })

  it('starts a report by asking for the district, municipality and ward', async () => {
    mockBackend()
    renderHome()
    const user = userEvent.setup({ delay: null })
    const finder = screen.getByRole('form', { name: 'Where is the problem?' })
    const municipalityList = within(finder).getByLabelText('Municipality')
    const wardList = within(finder).getByLabelText('Ward')

    expect(municipalityList).toBeDisabled()
    expect(wardList).toBeDisabled()

    await user.selectOptions(await within(finder).findByLabelText('District'), await screen.findByRole('option', { name: 'Lalitpur' }))
    expect(municipalityList).toBeEnabled()
    // Both pages of municipalities are listed.
    await user.selectOptions(municipalityList, await screen.findByRole('option', { name: 'Lalitpur Metropolitan City' }))
    expect(screen.getByRole('option', { name: 'Godawari Municipality' })).toBeInTheDocument()

    await user.selectOptions(wardList, await screen.findByRole('option', { name: 'Ward 2' }))
    await user.click(within(finder).getByRole('button', { name: 'Continue' }))

    expect(await screen.findByText('Report page ?district=4&municipality=40&ward=401')).toBeInTheDocument()
  })

  it('points to the first missing place when continuing too early', async () => {
    mockBackend()
    renderHome()
    const user = userEvent.setup({ delay: null })
    const finder = screen.getByRole('form', { name: 'Where is the problem?' })

    await user.click(within(finder).getByRole('button', { name: 'Continue' }))

    const districtList = within(finder).getByLabelText('District')
    expect(districtList).toHaveAccessibleDescription('Choose the district.')
    expect(districtList).toHaveAttribute('aria-invalid', 'true')
    expect(districtList).toHaveFocus()
    expect(screen.queryByText(/Report page/)).not.toBeInTheDocument()

    await user.selectOptions(districtList, await screen.findByRole('option', { name: 'Lalitpur' }))
    await user.click(within(finder).getByRole('button', { name: 'Continue' }))
    expect(within(finder).getByLabelText('Municipality')).toHaveAccessibleDescription('Choose the municipality.')
  })

  it('clears the municipality and ward when the district changes', async () => {
    mockBackend()
    renderHome()
    const user = userEvent.setup({ delay: null })
    const finder = screen.getByRole('form', { name: 'Where is the problem?' })
    const districtList = await within(finder).findByLabelText('District')

    await user.selectOptions(districtList, await screen.findByRole('option', { name: 'Lalitpur' }))
    await user.selectOptions(within(finder).getByLabelText('Municipality'), await screen.findByRole('option', { name: 'Lalitpur Metropolitan City' }))
    await user.selectOptions(districtList, 'Kathmandu')

    expect(within(finder).getByLabelText('Municipality')).toHaveValue('')
    expect(within(finder).getByLabelText('Ward')).toBeDisabled()
  })

  it('shows live figures from the backend', async () => {
    mockBackend()
    renderHome()

    expect(await within(figure('Issues reported')).findByText('9')).toBeInTheDocument()
    expect(within(figure('Being worked on')).getByText('3')).toBeInTheDocument()
    expect(within(figure('Resolved or closed')).getByText('3')).toBeInTheDocument()
    expect(within(figure('Municipalities covered')).getByText('21')).toBeInTheDocument()
  })

  it('lists the latest reports in a public register', async () => {
    mockBackend()
    renderHome()

    const register = await screen.findByRole('table', { name: 'Latest reports, newest first' })
    expect(within(register).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['No.', 'Issue', 'Place', 'Reported', 'Status'])

    const row = await registerRow('Damaged road near New Baneshwor')
    expect(within(row).getByRole('link', { name: 'Damaged road near New Baneshwor' })).toHaveAttribute('href', '/issues/1')
    expect(within(row).getByText('No. 0001')).toBeInTheDocument()
    expect(within(row).getByText('In Progress')).toBeInTheDocument()
    expect(within(row).getByText('Kathmandu Metropolitan City, ward 10')).toBeInTheDocument()
    expect(within(row).getByText('26 Mangsir 2083')).toBeInTheDocument()
    expect(within(await registerRow('Waste in Lalitpur')).getByText('No. 0002')).toBeInTheDocument()
  })

  it('narrows the register to one district', async () => {
    mockBackend()
    renderHome()
    const user = userEvent.setup({ delay: null })
    const filters = screen.getByRole('group', { name: 'Show reports from' })
    await registerRow('Waste in Lalitpur')

    expect(within(filters).getByRole('button', { name: 'All districts' })).toHaveAttribute('aria-pressed', 'true')
    // Phones show the shorter "All", but the button keeps its full name.
    expect(within(within(filters).getByRole('button', { name: 'All districts' })).getByText('All')).toHaveClass('sm:hidden')
    await user.click(within(filters).getByRole('button', { name: 'Lalitpur' }))

    expect(within(filters).getByRole('button', { name: 'Lalitpur' })).toHaveAttribute('aria-pressed', 'true')
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Damaged road near New Baneshwor' })).not.toBeInTheDocument())
    expect(screen.getByRole('link', { name: 'Waste in Lalitpur' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'See all issues' })).toHaveAttribute('href', '/issues?district=4')

    await user.click(within(filters).getByRole('button', { name: 'Bhaktapur' }))
    expect(await screen.findByText(/No issues have been reported in Bhaktapur yet\./)).toBeInTheDocument()
  })

  it('explains each step a report goes through', () => {
    mockBackend()
    renderHome()

    const steps = screen.getByRole('heading', { name: 'What happens after you report' }).closest('section')!
    const headings = within(steps).getAllByRole('heading', { level: 3 })
    const names = ['Submitted', 'Under Review', 'Assigned', 'In Progress', 'Resolved', 'Closed']
    expect(headings).toHaveLength(names.length)
    headings.forEach((heading, index) => expect(heading).toHaveAccessibleName(names[index]))
    // The steps are an ordered list, so their order is announced as well as shown.
    expect(within(steps).getByRole('list').tagName).toBe('OL')
    expect(within(steps).getAllByRole('listitem')).toHaveLength(names.length)
    // Each step is numbered, 1 to 6.
    within(steps).getAllByRole('listitem').forEach((step, index) => expect(step).toHaveTextContent(String(index + 1)))
    expect(within(steps).getByText('The issue is given to the team responsible for that ward.')).toBeInTheDocument()
  })

  it('lists the categories from the backend', async () => {
    mockBackend()
    renderHome()

    const category = (await screen.findByRole('heading', { name: 'Water Supply' })).closest('a')!
    expect(category).toHaveAttribute('href', '/issues?category=2')
    expect(within(category).getByText('Leaking pipes')).toBeInTheDocument()
    // The Nepali name leads the card, hidden from screen readers since it repeats the heading.
    expect(within(category).getByText('खानेपानी')).toHaveAttribute('lang', 'ne')
    expect(within(category).getByText('खानेपानी')).toHaveAttribute('aria-hidden', 'true')
  })

  it('shows how many reports each category has and how many are being worked on', async () => {
    mockBackend()
    renderHome()

    const water = (await screen.findByRole('heading', { name: 'Water Supply' })).closest('a')!
    expect(await within(water).findByText('5 reports')).toBeInTheDocument()
    expect(within(water).getByText('3 being worked on')).toBeInTheDocument()

    const road = screen.getByRole('heading', { name: 'Road Damage' }).closest('a')!
    expect(await within(road).findByText('0 reports')).toBeInTheDocument()
  })

  it('switches everything to Nepali with Nepali digits and BS dates', async () => {
    mockBackend()
    renderHome()

    await userEvent.click(screen.getByRole('button', { name: 'नेपाली' }))

    expect(screen.getByRole('heading', { level: 1, name: 'आफ्नो टोलमा सुधार गर्नुपर्ने कुरा रिपोर्ट गर्नुहोस्।' })).toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'समस्या कहाँ छ?' })).toBeInTheDocument()
    expect(await within(figure('समेटिएका नगरपालिका')).findByText('२१')).toBeInTheDocument()
    const row = await registerRow('Damaged road near New Baneshwor')
    expect(within(row).getByText('काम भइरहेको')).toBeInTheDocument()
    expect(within(row).getByText('काठमाडौं महानगरपालिका, वडा नं. १०')).toBeInTheDocument()
    expect(within(row).getByText('२६ मंसिर २०८३')).toBeInTheDocument()
    expect(within(row).getByText('दर्ता नं. ०००१')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'खानेपानी' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'ललितपुर' })).toBeInTheDocument()
  })

  it('shows AD dates when the calendar is switched', async () => {
    mockBackend()
    renderHome()

    await userEvent.click(screen.getByRole('button', { name: 'AD' }))

    expect(within(await registerRow('Damaged road near New Baneshwor')).getByText('12 Dec 2026')).toBeInTheDocument()
  })

  it('invites the first report when there are no issues', async () => {
    mockApi(() => page([]))
    renderHome()

    expect(await screen.findByText(/No issues have been reported yet\./)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Report the first one' })).toHaveAttribute('href', '/report')
    expect(await screen.findByText('No categories have been set up yet.')).toBeInTheDocument()
  })

  it('explains when the backend cannot be reached', async () => {
    mockApi(() => new Response('{"detail":"Server error."}', { status: 500, headers: { 'Content-Type': 'application/json' } }))
    renderHome()

    expect(await screen.findByText('The figures are not available right now. Please try again later.')).toBeInTheDocument()
    expect(await screen.findByText('Recent reports could not be loaded. Please try again later.')).toBeInTheDocument()
    expect(await screen.findByText('Categories could not be loaded. Please try again later.')).toBeInTheDocument()
    expect(await screen.findByText('The list of places could not be loaded. Please try again later.')).toBeInTheDocument()
    expect(within(figure('Issues reported')).getByText('–')).toBeInTheDocument()
  })
})
