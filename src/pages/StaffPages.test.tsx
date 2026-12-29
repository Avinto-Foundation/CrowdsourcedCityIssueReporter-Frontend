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

const STAFF_LIST = [
  { id: 21, full_name: 'Maya Gurung', username: 'maya', open_issue_count: 0 },
  { id: 20, full_name: 'Hari Staff', username: 'hari', open_issue_count: 1 },
  { id: 22, full_name: 'Bikash Rai', username: 'bikash', open_issue_count: 4 },
]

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
    if (path === '/api/issues/5/assignable-staff/') return STAFF_LIST
    if (path === '/api/issues/reopen-requests/') return page([])
    return page([])
  })
}

function calls(fetchMock: ReturnType<typeof mockApi>, method: string, path: string) {
  return fetchMock.mock.calls.filter(([input, init]) => (init?.method ?? 'GET') === method && new URL(String(input), 'http://localhost').pathname === path)
}

describe('Staff workspace list', () => {
  it('shows a staff member the reports assigned to them', async () => {
    const fetchMock = mockBackend()
    renderApp('/staff/reports')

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
    renderApp('/staff/reports')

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
    renderApp('/staff/reports')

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
  ])('offers no work steps for %s', async (_case, issue, user) => {
    mockBackend({ issue, user })
    renderApp('/staff/issues/5')

    await screen.findByRole('heading', { level: 1, name: 'Blocked drain' })
    expect(screen.queryByRole('button', { name: 'Start work' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mark as resolved' })).not.toBeInTheDocument()
  })

  it('still offers work steps on a hidden report, with a notice', async () => {
    mockBackend({ issue: { is_hidden: true } })
    renderApp('/staff/issues/5')

    expect(await screen.findByText(/hidden from the public after moderation/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start work' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'View the public page' })).not.toBeInTheDocument()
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

describe('Admin steps', () => {
  function body(fetchMock: ReturnType<typeof mockApi>, method: string, path: string) {
    const found = calls(fetchMock, method, path)
    return found.length ? JSON.parse(String(found.at(-1)![1]?.body)) : undefined
  }

  it('starts the review of a submitted report', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({ user: ADMIN, issue: { status: 'Submitted', assigned_to: null, assigned_to_details: null } })
    renderApp('/staff/issues/5')

    const card = within((await screen.findByRole('heading', { level: 3, name: 'Start the review' })).closest('form')!)
    await user.type(card.getByRole('textbox', { name: 'Remarks (optional)' }), 'Looking into it.')
    await user.click(card.getByRole('button', { name: 'Start review' }))

    await waitFor(() => expect(body(fetchMock, 'PATCH', '/api/issues/5/admin-status/')).toEqual({ status: 'Under Review', remarks: 'Looking into it.' }))
  })

  it('assigns an unassigned report, listing staff with their open reports', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({ user: ADMIN, issue: { status: 'Under Review', assigned_to: null, assigned_to_details: null } })
    renderApp('/staff/issues/5')

    const select = await screen.findByRole('combobox', { name: 'Staff member' })
    expect(within(select).getByRole('option', { name: 'Maya Gurung (0 open reports)' })).toBeInTheDocument()
    expect(within(select).getByRole('option', { name: 'Hari Staff (1 open report)' })).toBeInTheDocument()
    const assign = screen.getByRole('button', { name: 'Assign' })
    expect(assign).toBeDisabled()

    await user.selectOptions(select, '22')
    await user.click(assign)

    await waitFor(() => expect(body(fetchMock, 'PATCH', '/api/issues/5/assign/')).toEqual({ assigned_to: 22 }))
  })

  it('reassigns only to someone new', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({ user: ADMIN, issue: { status: 'In Progress' } })
    renderApp('/staff/issues/5')

    const select = await screen.findByRole('combobox', { name: 'Staff member' })
    expect(select).toHaveValue('20')
    expect(screen.getByRole('button', { name: 'Reassign' })).toBeDisabled()

    await user.selectOptions(select, '21')
    await user.click(screen.getByRole('button', { name: 'Reassign' }))

    await waitFor(() => expect(body(fetchMock, 'PATCH', '/api/issues/5/assign/')).toEqual({ assigned_to: 21 }))
  })

  it('says when the municipality has no staff', async () => {
    mockBackend({ user: ADMIN, answer: (path) => (path === '/api/issues/5/assignable-staff/' ? [] : undefined) })
    renderApp('/staff/issues/5')

    expect(await screen.findByText('This municipality has no active staff accounts yet.')).toBeInTheDocument()
  })

  it('changes the priority with remarks', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({ user: ADMIN })
    renderApp('/staff/issues/5')

    const card = within((await screen.findByRole('heading', { level: 3, name: 'Change priority' })).closest('form')!)
    expect(card.getByRole('button', { name: 'Save priority' })).toBeDisabled()
    await user.selectOptions(card.getByRole('combobox', { name: 'Priority' }), 'Urgent')
    await user.type(card.getByRole('textbox', { name: 'Remarks (optional)' }), 'Water is rising.')
    await user.click(card.getByRole('button', { name: 'Save priority' }))

    await waitFor(() => expect(body(fetchMock, 'PATCH', '/api/issues/5/priority/')).toEqual({ priority: 'Urgent', remarks: 'Water is rising.' }))
  })

  it('shows the backend message when a step is refused', async () => {
    const user = userEvent.setup()
    mockBackend({
      user: ADMIN,
      answer: (path) => (path === '/api/issues/5/assign/' ? jsonResponse(400, { assigned_to: ['The selected user is inactive.'] }) : undefined),
    })
    renderApp('/staff/issues/5')

    await user.selectOptions(await screen.findByRole('combobox', { name: 'Staff member' }), '21')
    await user.click(screen.getByRole('button', { name: 'Reassign' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('The selected user is inactive.')
  })

  describe('a resolved report', () => {
    function resolvedHistory(resolvedAt: string) {
      return [
        ...HISTORY.statuses,
        { id: 3, previous_status: 'In Progress', new_status: 'Resolved', entry_type: 'Status Change', changed_by: { id: 20, full_name: 'Hari Staff', role: 'Municipality Staff' }, remarks: '', created_at: resolvedAt },
      ]
    }

    it('cannot be closed while the reporter can still ask to reopen it', async () => {
      mockBackend({
        user: ADMIN,
        issue: { status: 'Resolved' },
        answer: (path) => (path === '/api/issues/5/status-history/' ? resolvedHistory(new Date(Date.now() - 2 * 86400000).toISOString()) : undefined),
      })
      renderApp('/staff/issues/5')

      expect(await screen.findByText(/can ask to reopen this report until/)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Close the report' })).toBeDisabled()
      // Finished reports cannot be reassigned or reprioritised.
      expect(screen.queryByRole('combobox', { name: 'Staff member' })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Save priority' })).not.toBeInTheDocument()
    })

    it('is closed after the reopening window', async () => {
      const user = userEvent.setup()
      const fetchMock = mockBackend({
        user: ADMIN,
        issue: { status: 'Resolved' },
        answer: (path) => (path === '/api/issues/5/status-history/' ? resolvedHistory('2026-12-01T06:00:00Z') : undefined),
      })
      renderApp('/staff/issues/5')

      await user.click(await screen.findByRole('button', { name: 'Close the report' }))

      await waitFor(() => expect(body(fetchMock, 'PATCH', '/api/issues/5/admin-status/')).toEqual({ status: 'Closed', remarks: '' }))
    })

    it('lets the admin decide on a request to reopen it', async () => {
      const user = userEvent.setup()
      const fetchMock = mockBackend({
        user: ADMIN,
        issue: { status: 'Resolved' },
        answer: (path, _request, url) => {
          if (path === '/api/issues/reopen-requests/') {
            expect(url.searchParams.get('status')).toBe('Pending')
            expect(url.searchParams.get('issue')).toBe('5')
            return page([{ id: 9, issue: { id: 5, title: 'Blocked drain', status: 'Resolved', priority: 'High' }, requested_by: { id: 3, full_name: 'Ram Thapa', role: 'Registered User' }, reason: 'It is blocked again.', status: 'Pending', created_at: '2026-12-20T06:00:00Z' }])
          }
          if (path === '/api/issues/reopen-requests/9/review/') return { id: 9 }
          return undefined
        },
      })
      renderApp('/staff/issues/5')

      expect(await screen.findByText('It is blocked again.')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Close the report' })).not.toBeInTheDocument()
      await user.type(screen.getByRole('textbox', { name: 'Reply to the reporter (optional)' }), 'We will check again.')
      await user.click(screen.getByRole('button', { name: 'Reopen the report' }))

      await waitFor(() => expect(body(fetchMock, 'PATCH', '/api/issues/reopen-requests/9/review/')).toEqual({ status: 'Approved', review_remarks: 'We will check again.' }))
    })
  })

  it('offers nothing on a closed report or to staff', async () => {
    mockBackend({ user: ADMIN, issue: { status: 'Closed' } })
    const first = renderApp('/staff/issues/5')
    await screen.findByRole('heading', { level: 1, name: 'Blocked drain' })
    expect(screen.queryByRole('heading', { name: 'Manage this report' })).not.toBeInTheDocument()
    first.unmount()

    mockBackend({ user: STAFF })
    renderApp('/staff/issues/5')
    await screen.findByRole('heading', { level: 1, name: 'Blocked drain' })
    expect(screen.queryByRole('heading', { name: 'Manage this report' })).not.toBeInTheDocument()
  })

  it('keeps the report on screen while it reloads after a change', async () => {
    const user = userEvent.setup()
    mockBackend({ user: ADMIN, issue: { status: 'In Progress' } })
    renderApp('/staff/issues/5')

    await user.selectOptions(await screen.findByRole('combobox', { name: 'Staff member' }), '21')
    await user.click(screen.getByRole('button', { name: 'Reassign' }))

    expect(screen.queryByText('Loading report…')).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Blocked drain' })).toBeInTheDocument()
  })
})

describe('Comments on the staff report page', () => {
  const COMMENTS = [
    { id: 70, issue: 5, user: 7, content: 'Still blocked this morning.', created_at: '2026-12-20T06:00:00Z', updated_at: '2026-12-20T06:00:00Z' },
    { id: 71, issue: 5, user: 8, content: 'Rude words here.', created_at: '2026-12-21T06:00:00Z', updated_at: '2026-12-21T06:00:00Z' },
  ]

  it('lets an admin remove a comment with a reason', async () => {
    let removed = false
    const fetchMock = mockBackend({
      user: ADMIN,
      answer: (path, request) => {
        if (path === '/api/issues/comments/71/remove/' && request.method === 'POST') {
          removed = true
          return { detail: 'Comment removed.' }
        }
        if (path === '/api/issues/5/comments/') return page(removed ? COMMENTS.slice(0, 1) : COMMENTS)
        return undefined
      },
    })
    const user = userEvent.setup()
    renderApp('/staff/issues/5')

    const section = (await screen.findByRole('heading', { name: /^Comments/ })).closest('section') as HTMLElement
    const row = (await within(section).findByText('Rude words here.')).closest('li') as HTMLElement
    await user.click(within(row).getByRole('button', { name: 'Remove' }))
    await user.type(within(row).getByLabelText(/Reason/), 'Offensive language')
    await user.click(within(row).getByRole('button', { name: 'Yes, remove' }))

    expect(await within(section).findByText('The comment was removed.')).toBeInTheDocument()
    expect(within(section).queryByText('Rude words here.')).not.toBeInTheDocument()
    expect(calls(fetchMock, 'POST', '/api/issues/comments/71/remove/')[0][1]?.body).toBe(JSON.stringify({ reason: 'Offensive language' }))
  })

  it('shows municipality staff the comments without a remove button', async () => {
    mockBackend({ answer: (path) => (path === '/api/issues/5/comments/' ? page(COMMENTS) : undefined) })
    renderApp('/staff/issues/5')

    expect(await screen.findByText('Still blocked this morning.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument()
  })
})
