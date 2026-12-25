import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { AuthUser } from '../lib/auth'
import type { LatLng } from '../lib/issues'
import { jsonResponse, makeIssue, makeIssueDetail, makeUser, mockApi, page, type MockRequest, type MockResult } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

// The map needs a real browser, so a button stands in for it.
vi.mock('../components/report/LocationPicker', () => ({
  LocationPicker: ({ onChange, error, ref }: { onChange: (location: LatLng) => void; error?: string; ref?: React.Ref<HTMLButtonElement> }) => (
    <div>
      <button ref={ref} type="button" name="location" onClick={() => onChange({ lat: 27.6712345678, lng: 85.3123456789 })}>
        Place test pin
      </button>
      {error && <p>{error}</p>}
    </div>
  ),
}))

// jsdom cannot draw images, so photos are used as they are.
vi.mock('../lib/photos', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../lib/photos')>()),
  prepareReportPhoto: async (file: File) => file,
}))

beforeEach(() => {
  URL.createObjectURL = vi.fn(() => 'blob:preview')
  URL.revokeObjectURL = vi.fn()
})

interface Options {
  user?: AuthUser | null
  create?: (request: MockRequest) => MockResult
  upload?: () => MockResult
  duplicates?: MockResult
}

/** A backend with places, two categories and a logged-in resident by default. */
function mockBackend({ user = makeUser(), create, upload, duplicates }: Options = {}) {
  return mockApi((url, request) => {
    const path = url.pathname
    const params = url.searchParams

    if (path === '/api/auth/csrf/') return { csrfToken: 'token' }
    if (path === '/api/auth/profile/') return user ?? jsonResponse(401, { detail: 'Not logged in.' })
    if (path === '/api/auth/refresh/') return jsonResponse(401, { detail: 'No refresh token.' })
    if (path === '/api/geography/districts/') return page([{ id: 4, district_name: 'Lalitpur', district_name_ne: 'ललितपुर' }])
    if (path === '/api/geography/municipalities/' && params.get('district_id') === '4') {
      return page([{ id: 40, district: 4, district_name: 'Lalitpur', district_name_ne: 'ललितपुर', municipality_name: 'Lalitpur Metropolitan City', municipality_name_ne: 'ललितपुर महानगरपालिका' }])
    }
    if (path === '/api/geography/wards/' && params.get('municipality_id') === '40') {
      return page([{ id: 401, ward_number: 1, municipality: 40, municipality_name: 'Lalitpur Metropolitan City', municipality_name_ne: 'ललितपुर महानगरपालिका', district: 4, district_name: 'Lalitpur', district_name_ne: 'ललितपुर' }])
    }
    if (path === '/api/categories/') {
      return page([
        { id: 1, category_name_en: 'Road Damage', category_name_ne: 'सडक क्षति', description_en: 'Potholes', description_ne: 'खाल्डा', is_active: true, created_at: '2026-11-24T08:39:48Z' },
        { id: 2, category_name_en: 'Streetlights', category_name_ne: 'सडक बत्ती', description_en: 'Broken lights', description_ne: 'बिग्रेका बत्ती', is_active: true, created_at: '2026-11-24T08:39:48Z' },
      ])
    }
    if (path === '/api/issues/check-duplicates/') return duplicates ?? { radius_meters: 100, count: 0, possible_duplicates: [] }
    if (path === '/api/issues/create/') return create ? create(request) : jsonResponse(201, makeIssue({ id: 42, title: 'Broken streetlight' }))
    if (path === '/api/issues/42/images/') return request.method === 'POST' ? (upload ? upload() : jsonResponse(201, {})) : page([])
    if (path === '/api/issues/42/') return makeIssueDetail({ id: 42, title: 'Broken streetlight', status: 'Submitted', is_reporter: true })
    if (path === '/api/issues/42/status-history/') return []
    if (path.endsWith('/images/')) return page([])
    return jsonResponse(404, { detail: 'Not found.' })
  })
}

/** Requests sent to a path, with their method and body. */
function requestsTo(fetchMock: ReturnType<typeof mockApi>, path: string) {
  return fetchMock.mock.calls
    .filter(([input]) => new URL(String(input), 'http://localhost').pathname === path)
    .map(([, init]) => ({ method: init?.method ?? 'GET', body: init?.body }))
}

/** Fill in every required part of the form, starting from a link with the ward chosen. */
async function fillForm(user: ReturnType<typeof userEvent.setup>) {
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Ward' })).toHaveValue('401'))
  await user.click(screen.getByRole('button', { name: 'Place test pin' }))
  await user.click(await screen.findByRole('radio', { name: /Streetlights/ }))
  await user.type(screen.getByRole('textbox', { name: 'Title' }), '  Broken streetlight  ')
  await user.type(screen.getByRole('textbox', { name: 'Description' }), 'Dark for a week.')
}

const FROM_HOMEPAGE = '/report?district=4&municipality=40&ward=401'

describe('ReportPage', () => {
  it('sends guests to log in first', async () => {
    mockBackend({ user: null })
    renderApp('/report')

    expect(await screen.findByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument()
  })

  it('tells staff accounts that reporting is for residents', async () => {
    mockBackend({ user: makeUser({ role: 'Municipality Staff' }) })
    renderApp('/report')

    expect(await screen.findByRole('heading', { level: 1, name: 'Reporting is for residents' })).toBeInTheDocument()
    expect(screen.queryByRole('form')).not.toBeInTheDocument()
  })

  it('starts with the place chosen on the homepage', async () => {
    mockBackend()
    renderApp(FROM_HOMEPAGE)

    expect(await screen.findByRole('heading', { level: 1, name: 'Report an issue' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Ward' })).toHaveValue('401'))
    expect(screen.getByRole('combobox', { name: 'District' })).toHaveValue('4')
    expect(screen.getByRole('combobox', { name: 'Municipality' })).toHaveValue('40')
  })

  it('says what is missing and moves focus to the first gap', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend()
    renderApp('/report')
    await screen.findByRole('radio', { name: /Road Damage/ })

    await user.click(screen.getByRole('button', { name: 'Submit report' }))

    expect(screen.getByRole('combobox', { name: 'District' })).toHaveFocus()
    expect(screen.getByText('Choose the district.')).toBeInTheDocument()
    expect(screen.getByText('Place the pin on the map.')).toBeInTheDocument()
    expect(screen.getByText('Choose the type of problem.')).toBeInTheDocument()
    expect(screen.getByText('Enter a title.')).toBeInTheDocument()
    expect(screen.getByText('Describe the problem.')).toBeInTheDocument()
    expect(requestsTo(fetchMock, '/api/issues/create/')).toHaveLength(0)
  })

  it('sends the report and its photos, then opens the new report', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend()
    renderApp(FROM_HOMEPAGE)
    await fillForm(user)
    await user.upload(screen.getByLabelText('Add photos'), new File(['photo'], 'light.png', { type: 'image/png' }))
    expect(await screen.findByRole('img', { name: 'Photo 1 you chose' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Submit report' }))

    expect(await screen.findByText('Your report has been submitted')).toBeInTheDocument()
    expect(screen.getByText(/Its register number is No\. 0042/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Broken streetlight' })).toBeInTheDocument()

    const [created] = requestsTo(fetchMock, '/api/issues/create/')
    expect(JSON.parse(String(created.body))).toEqual({
      category: 2,
      ward: 401,
      title: 'Broken streetlight',
      description: 'Dark for a week.',
      // Rounded to the 6 decimal places the backend stores.
      latitude: 27.671235,
      longitude: 85.312346,
    })
    const uploads = requestsTo(fetchMock, '/api/issues/42/images/').filter((request) => request.method === 'POST')
    expect(uploads).toHaveLength(1)
    const form = uploads[0].body as FormData
    expect(form.get('image_type')).toBe('Reporter')
    expect((form.get('image') as File).name).toBe('light.jpg')
  })

  it('still opens the report when a photo fails to upload, and says so', async () => {
    const user = userEvent.setup()
    mockBackend({ upload: () => jsonResponse(400, { image: ['Image size cannot exceed 5 MB.'] }) })
    renderApp(FROM_HOMEPAGE)
    await fillForm(user)
    await user.upload(screen.getByLabelText('Add photos'), new File(['photo'], 'light.jpg', { type: 'image/jpeg' }))
    await screen.findByRole('img', { name: 'Photo 1 you chose' })

    await user.click(screen.getByRole('button', { name: 'Submit report' }))

    expect(await screen.findByText('Your report has been submitted')).toBeInTheDocument()
    expect(screen.getByText('1 photo could not be uploaded.')).toBeInTheDocument()
  })

  it('allows at most three photos', async () => {
    const user = userEvent.setup()
    mockBackend()
    renderApp(FROM_HOMEPAGE)
    await screen.findByRole('radio', { name: /Road Damage/ })

    const files = [1, 2, 3, 4].map((number) => new File(['photo'], `${number}.jpg`, { type: 'image/jpeg' }))
    await user.upload(screen.getByLabelText('Add photos'), files)

    expect(await screen.findAllByRole('img', { name: /you chose/ })).toHaveLength(3)
    expect(screen.getByText('You can add up to 3 photos. Remove one to add another.')).toBeInTheDocument()
    expect(screen.getByLabelText('Add another photo')).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Remove photo 2' }))
    expect(screen.getAllByRole('img', { name: /you chose/ })).toHaveLength(2)
    expect(screen.getByLabelText('Add another photo')).toBeEnabled()
  })

  it('shows similar reports nearby once the type and spot are chosen', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({
      duplicates: { radius_meters: 100, count: 1, possible_duplicates: [{ issue: makeIssue({ id: 7, title: 'Streetlight out near the temple' }), distance_meters: 38.4 }] },
    })
    renderApp(FROM_HOMEPAGE)
    await fillForm(user)

    const nearby = await screen.findByRole('region', { name: 'A similar report is nearby' })
    expect(within(nearby).getByText('38 m away')).toBeInTheDocument()
    const link = within(nearby).getByRole('link', { name: /Streetlight out near the temple/ })
    expect(link).toHaveAttribute('href', '/issues/7')
    expect(link).toHaveAttribute('target', '_blank')
    const [check] = requestsTo(fetchMock, '/api/issues/check-duplicates/')
    expect(JSON.parse(String(check.body))).toEqual({ category: 2, latitude: 27.671235, longitude: 85.312346 })
  })

  it('shows the backend’s location error next to the map', async () => {
    const user = userEvent.setup()
    mockBackend({ create: () => jsonResponse(400, { location: ['The issue location must be within the Kathmandu Valley.'] }) })
    renderApp(FROM_HOMEPAGE)
    await fillForm(user)

    await user.click(screen.getByRole('button', { name: 'Submit report' }))

    expect(await screen.findByText('The location must be within the Kathmandu Valley (Kathmandu, Lalitpur or Bhaktapur).')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Place test pin' })).toHaveFocus()
  })

  it('explains when the account cannot report', async () => {
    const user = userEvent.setup()
    mockBackend({ create: () => jsonResponse(403, { detail: 'Only registered users can report issues.' }) })
    renderApp(FROM_HOMEPAGE)
    await fillForm(user)

    await user.click(screen.getByRole('button', { name: 'Submit report' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('This account cannot report issues.')
  })
})
