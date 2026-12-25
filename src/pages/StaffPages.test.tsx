import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import i18n from '../i18n'
import type { AuthUser } from '../lib/auth'
import type { IssueHistory, StaffIssue } from '../lib/staff'
import { jsonResponse, makeIssueDetail, makeStaffIssue, makeUser, mockApi, page, type MockRequest, type MockResult } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

// Leaflet needs a real browser.
vi.mock('../components/staff/LocationView', () => ({
  LocationView: ({ latitude, longitude }: { latitude: number; longitude: number }) => <div>{`Map at ${latitude}, ${longitude}`}</div>,
}))

const STAFF = makeUser({ id: 20, username: 'hari', full_name: 'Hari Staff', role: 'Municipality Staff' })
const ADMIN = makeUser({ id: 30, username: 'gita', full_name: 'Gita Admin', role: 'District Admin' })

const HISTORY: IssueHistory = {
  statuses: [
    { id: 1, previous_status: 'Submitted', new_status: 'Under Review', entry_type: 'Status Change', changed_by: { id: 30, full_name: 'Gita Admin', role: 'District Admin' }, remarks: 'Checked on site.', created_at: '2026-12-13T06:00:00Z' },
    { id: 2, previous_status: 'Under Review', new_status: 'Assigned', entry_type: 'Status Change', changed_by: { id: 30, full_name: 'Gita Admin', role: 'District Admin' }, remarks: '', created_at: '2026-12-14T06:00:00Z' },
  ],
  assignments: [
    { id: 1, previous_assignee: null, new_assignee: { id: 20, full_name: 'Hari Staff', role: 'Municipality Staff' }, assigned_by: { id: 30, full_name: 'Gita Admin', role: 'District Admin' }, created_at: '2026-12-14T06:00:00Z' },
  ],
  priorities: [
    { id: 1, previous_priority: 'Medium', new_priority: 'High', changed_by: { id: 30, full_name: 'Gita Admin', role: 'District Admin' }, remarks: 'Near a school.', created_at: '2026-12-15T06:00:00Z' },
  ],
}

interface Options {
  user?: AuthUser | null
  issue?: Partial<StaffIssue>
  list?: StaffIssue[]
  answer?: (path: string, request: MockRequest, url: URL) => MockResult | undefined
}

function mockBackend({ user = STAFF, issue = {}, list, answer }: Options = {}) {
  return mockApi((url, request) => {
    const path = url.pathname
    const answered = answer?.(path, request, url)
    if (answered !== undefined) return answered
    if (path === '/api/auth/csrf/') return { csrfToken: 'token' }
    if (path === '/api/auth/profile/') return user ?? jsonResponse(401, { detail: 'Not logged in.' })
    if (path === '/api/auth/refresh/') return jsonResponse(401, { detail: 'No refresh token.' })
    if (path === '/api/issues/notifications/unread-count/') return { unread_count: 0 }
    if (path === '/api/issues/assigned/' || path === '/api/issues/admin/') return page(list ?? [makeStaffIssue({ id: 5, title: 'Blocked drain', priority: 'High' })])
    if (path === '/api/issues/admin/5/') return makeStaffIssue({ id: 5, title: 'Blocked drain', priority: 'High', ...issue })
    if (path === '/api/issues/5/status-history/') return HISTORY.statuses
    if (path === '/api/issues/5/assignment-history/') return HISTORY.assignments
    if (path === '/api/issues/5/priority-history/') return HISTORY.priorities
    if (path === '/api/issues/5/') return makeIssueDetail({ id: 5, title: 'Blocked drain' })
    return page([])
  })
}

function calls(fetchMock: ReturnType<typeof mockApi>, method: string, path: string) {
  return fetchMock.mock.calls.filter(([input, init]) => (init?.method ?? 'GET') === method && new URL(String(input), 'http://localhost').pathname === path)
}

describe('Staff workspace list', () => {
  it('shows a staff member the reports assigned to them', async () => {
    const fetchMock = mockBackend()
    renderApp('/staff')

    expect(await screen.findByRole('heading', { level: 1, name: 'Assigned to you' })).toBeInTheDocument()
    const row = await screen.findByRole('link', { name: /Blocked drain/ })
    expect(row).toHaveAttribute('href', '/staff/issues/5')
    expect(row).toHaveTextContent('High priority')
    expect(calls(fetchMock, 'GET', '/api/issues/assigned/')).toHaveLength(1)
    // Admin-only filters are not offered.
    expect(screen.queryByRole('combobox', { name: 'Assignment' })).not.toBeInTheDocument()
  })

  it('shows a district admin their district with the assignee and extra filters', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({ user: ADMIN })
    renderApp('/staff')

    expect(await screen.findByRole('heading', { level: 1, name: 'Reports in your district' })).toBeInTheDocument()
    expect(await screen.findByText('Assigned to Hari Staff')).toBeInTheDocument()

    await user.selectOptions(screen.getByRole('combobox', { name: 'Assignment' }), 'unassigned')
    await user.click(screen.getByRole('checkbox', { name: /not updated for 7 days/ }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Priority' }), 'Urgent')

    await waitFor(() => {
      const last = new URL(String(calls(fetchMock, 'GET', '/api/issues/admin/').at(-1)![0]), 'http://localhost')
      expect(last.searchParams.get('unassigned')).toBe('true')
      expect(last.searchParams.get('inactive_days')).toBe('7')
      expect(last.searchParams.get('priority')).toBe('Urgent')
    })
  })

  it('says when nothing is assigned', async () => {
    mockBackend({ list: [] })
    renderApp('/staff')

    expect(await screen.findByText('Nothing is assigned to you right now.')).toBeInTheDocument()
  })

  it('sends guests to log in and tells residents it is for staff', async () => {
    mockBackend({ user: null })
    const first = renderApp('/staff')
    expect(await screen.findByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument()
    first.unmount()

    mockBackend({ user: makeUser() })
    renderApp('/staff')
    expect(await screen.findByRole('heading', { level: 1, name: 'This page is for staff' })).toBeInTheDocument()
  })

  it('replaces the report button with the workspace for staff', async () => {
    mockBackend()
    renderApp('/')

    const header = screen.getByRole('banner')
    expect(await within(header).findByRole('link', { name: 'Staff workspace' })).toHaveAttribute('href', '/staff')
    expect(within(header).queryByRole('link', { name: 'Report an issue' })).not.toBeInTheDocument()
  })
})

describe('Staff report page', () => {
  it('shows full details, the exact location and the history', async () => {
    mockBackend()
    renderApp('/staff/issues/5')

    expect(await screen.findByRole('heading', { level: 1, name: 'Blocked drain' })).toBeInTheDocument()
    expect(screen.getByText('Ram Thapa')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'ram@example.com' })).toHaveAttribute('href', 'mailto:ram@example.com')
    expect(await screen.findByText('Map at 27.717213, 85.324087')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open in OpenStreetMap' })).toHaveAttribute('href', expect.stringContaining('mlat=27.717213'))

    const history = within(screen.getByRole('complementary', { name: 'History' }))
    expect(await history.findByText('Submitted → Under Review')).toBeInTheDocument()
    expect(history.getByText('Assigned to Hari Staff')).toBeInTheDocument()
    expect(history.getByText('Priority Medium → High')).toBeInTheDocument()
    expect(history.getByText('“Near a school.”')).toBeInTheDocument()
    expect(history.getAllByText(/by Gita Admin \(District administrator\)/)).not.toHaveLength(0)
  })

  it('lets the assigned staff member start work', async () => {
    const user = userEvent.setup()
    let status: StaffIssue['status'] = 'Assigned'
    const fetchMock = mockBackend({
      answer: (path, request) => {
        if (path === '/api/issues/5/status/' && request.method === 'PATCH') {
          status = 'In Progress'
          return { id: 3 }
        }
        if (path === '/api/issues/admin/5/') return makeStaffIssue({ id: 5, title: 'Blocked drain', status })
        return undefined
      },
    })
    renderApp('/staff/issues/5')

    await user.type(await screen.findByRole('textbox', { name: 'Remarks (optional)' }), 'Crew on the way.')
    await user.click(screen.getByRole('button', { name: 'Start work' }))

    expect(await screen.findByRole('heading', { level: 2, name: 'Mark as resolved' })).toBeInTheDocument()
    expect(JSON.parse(String(calls(fetchMock, 'PATCH', '/api/issues/5/status/')[0][1]?.body))).toEqual({ status: 'In Progress', remarks: 'Crew on the way.' })
  })

  it('marks a report resolved', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({ issue: { status: 'In Progress' } })
    renderApp('/staff/issues/5')

    await user.click(await screen.findByRole('button', { name: 'Mark as resolved' }))

    await waitFor(() => expect(calls(fetchMock, 'PATCH', '/api/issues/5/status/')).toHaveLength(1))
    expect(JSON.parse(String(calls(fetchMock, 'PATCH', '/api/issues/5/status/')[0][1]?.body))).toEqual({ status: 'Resolved', remarks: '' })
  })

  it('shows the backend message when a step is refused', async () => {
    const user = userEvent.setup()
    mockBackend({ answer: (path) => (path === '/api/issues/5/status/' ? jsonResponse(400, { detail: 'Status cannot change from Assigned to In Progress.' }) : undefined) })
    renderApp('/staff/issues/5')

    await user.click(await screen.findByRole('button', { name: 'Start work' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Status cannot change from Assigned to In Progress.')
  })

  it.each([
    ['another staff member', { assigned_to: 99, assigned_to_details: { id: 99, full_name: 'Other', role: 'Municipality Staff' as const } }, STAFF],
    ['an admin', {}, ADMIN],
    ['a resolved report', { status: 'Resolved' as const }, STAFF],
    ['a hidden report', { is_hidden: true }, STAFF],
  ])('offers no work steps for %s', async (_case, issue, user) => {
    mockBackend({ issue, user })
    renderApp('/staff/issues/5')

    await screen.findByRole('heading', { level: 1, name: 'Blocked drain' })
    expect(screen.queryByRole('button', { name: 'Start work' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mark as resolved' })).not.toBeInTheDocument()
  })

  it('explains when a report is not theirs to manage', async () => {
    mockBackend({ answer: (path) => (path === '/api/issues/admin/5/' ? jsonResponse(403, { detail: 'You do not have permission.' }) : undefined) })
    renderApp('/staff/issues/5')

    expect(await screen.findByRole('heading', { level: 1, name: 'Report not available' })).toBeInTheDocument()
  })

  it('links staff from the public page to manage the report', async () => {
    mockBackend()
    renderApp('/issues/5')

    expect(await screen.findByRole('link', { name: 'Manage this report' })).toHaveAttribute('href', '/staff/issues/5')
  })

  it('is shown in Nepali', async () => {
    await i18n.changeLanguage('ne')
    mockBackend()
    renderApp('/staff/issues/5')

    expect(await screen.findByRole('heading', { level: 2, name: 'काम सुरु गर्नुहोस्' })).toBeInTheDocument()
    expect(await screen.findByText('प्राथमिकता मध्यम → उच्च')).toBeInTheDocument()
  })
})
