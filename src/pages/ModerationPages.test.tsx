import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import type { AuthUser } from '../lib/auth'
import type { AdminReopenRequest, IssueFlag } from '../lib/moderation'
import { jsonResponse, makeUser, mockApi, page, type MockRequest, type MockResult } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

const STAFF = makeUser({ id: 20, full_name: 'Hari Staff', role: 'Municipality Staff' })
const ADMIN = makeUser({ id: 30, full_name: 'Gita Admin', role: 'District Admin' })

function flag(overrides: Partial<IssueFlag> = {}): IssueFlag {
  return {
    id: 1,
    issue: { id: 5, title: 'Blocked drain', status: 'Submitted', is_hidden: false },
    flagged_by: { id: 7, full_name: 'Sita Shrestha', role: 'Registered User' },
    reason: 'Fake',
    details: 'There is no drain here.',
    status: 'Pending',
    reviewed_by: null,
    reviewed_at: null,
    review_notes: '',
    created_at: '2026-12-20T06:00:00Z',
    ...overrides,
  }
}

function reopenRequest(overrides: Partial<AdminReopenRequest> = {}): AdminReopenRequest {
  return {
    id: 9,
    issue: { id: 6, title: 'Broken streetlight', status: 'Resolved', priority: 'Medium' },
    requested_by: { id: 7, full_name: 'Sita Shrestha', role: 'Registered User' },
    reason: 'The light went out again.',
    status: 'Pending',
    reviewed_by: null,
    review_remarks: '',
    created_at: '2026-12-21T06:00:00Z',
    reviewed_at: null,
    ...overrides,
  }
}

function mockBackend(user: AuthUser, answer?: (path: string, request: MockRequest, url: URL) => MockResult | undefined) {
  return mockApi((url, request) => {
    const path = url.pathname
    const answered = answer?.(path, request, url)
    if (answered !== undefined) return answered
    if (path === '/api/auth/csrf/') return { csrfToken: 'token' }
    if (path === '/api/auth/profile/') return user
    if (path === '/api/auth/refresh/') return jsonResponse(401, { detail: 'No refresh token.' })
    if (path === '/api/issues/notifications/unread-count/') return { unread_count: 0 }
    if (path === '/api/issues/dashboard/') return jsonResponse(500, {})
    return page([])
  })
}

function calls(fetchMock: ReturnType<typeof mockApi>, method: string, path: string) {
  return fetchMock.mock.calls.filter(([input, init]) => (init?.method ?? 'GET') === method && new URL(String(input), 'http://localhost').pathname === path)
}

describe('Flags', () => {
  it('lists pending flags first and filters by status and reason', async () => {
    const fetchMock = mockBackend(ADMIN, (path) => (path === '/api/issues/flags/' ? page([flag()]) : undefined))
    const user = userEvent.setup()
    renderApp('/staff/flags')

    expect(await screen.findByRole('heading', { level: 1, name: 'Flags' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Blocked drain' })).toHaveAttribute('href', '/staff/issues/5')
    expect(screen.getByText('Flagged as: Not a real problem')).toBeInTheDocument()
    expect(screen.getByText('“There is no drain here.”')).toBeInTheDocument()
    expect(screen.getByText(/Flagged by Sita Shrestha/)).toBeInTheDocument()
    const last = () => new URL(String(calls(fetchMock, 'GET', '/api/issues/flags/').at(-1)?.[0]), 'http://localhost').searchParams
    expect(last().get('status')).toBe('Pending')

    await user.selectOptions(screen.getByLabelText('Status'), 'all')
    await waitFor(() => expect(last().get('status')).toBeNull())
    await user.selectOptions(screen.getByLabelText('Reason'), 'Duplicate')
    await waitFor(() => expect(last().get('reason')).toBe('Duplicate'))
  })

  it('hides a report with notes and refreshes the counts', async () => {
    let settled = false
    const fetchMock = mockBackend(ADMIN, (path, request) => {
      if (path === '/api/issues/flags/1/review/' && request.method === 'PATCH') {
        settled = true
        return flag({ status: 'Reviewed' })
      }
      if (path === '/api/issues/flags/') return page(settled ? [] : [flag()])
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/staff/flags')

    await user.type(await screen.findByLabelText(/Notes/), 'Photo is from another city.')
    await user.click(screen.getByRole('button', { name: 'Hide report' }))

    expect(await screen.findByText('"Blocked drain" is now hidden from the public.')).toBeInTheDocument()
    expect(calls(fetchMock, 'PATCH', '/api/issues/flags/1/review/')[0][1]?.body).toBe(JSON.stringify({ status: 'Reviewed', hide_issue: true, notes: 'Photo is from another city.' }))
    expect(await screen.findByText('No flags are waiting for a decision.')).toBeInTheDocument()
  })

  it('dismisses a flag, and restores a hidden report', async () => {
    const fetchMock = mockBackend(ADMIN, (path) => {
      if (path === '/api/issues/flags/1/review/') return flag({ status: 'Dismissed' })
      if (path === '/api/issues/5/visibility/') return { is_hidden: false }
      if (path === '/api/issues/flags/') {
        return page([
          flag(),
          flag({ id: 2, issue: { id: 8, title: 'Graffiti', status: 'Submitted', is_hidden: true }, status: 'Reviewed', reviewed_by: { id: 30, full_name: 'Gita Admin', role: 'District Admin' }, reviewed_at: '2026-12-22T06:00:00Z', review_notes: 'Offensive photo.' }),
        ])
      }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/staff/flags?status=all')

    const hiddenRow = (await screen.findByRole('link', { name: 'Graffiti' })).closest('li') as HTMLElement
    expect(within(hiddenRow).getByText('Notes: Offensive photo.')).toBeInTheDocument()
    expect(within(hiddenRow).queryByRole('button', { name: 'Hide report' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Dismiss flag' }))
    expect(await screen.findByText('The flag on "Blocked drain" was dismissed.')).toBeInTheDocument()

    await user.click(within(hiddenRow).getByRole('button', { name: 'Show report to the public again' }))
    await waitFor(() => expect(calls(fetchMock, 'PATCH', '/api/issues/8/visibility/')[0][1]?.body).toBe(JSON.stringify({ is_hidden: false })))
  })

  it('lets the same row restore a report it just hid', async () => {
    let hidden = false
    mockBackend(ADMIN, (path, request) => {
      if (path === '/api/issues/flags/1/review/' && request.method === 'PATCH') {
        hidden = true
        return flag({ status: 'Reviewed' })
      }
      if (path === '/api/issues/5/visibility/') return { is_hidden: false }
      if (path === '/api/issues/flags/') return page([hidden ? flag({ status: 'Reviewed', issue: { id: 5, title: 'Blocked drain', status: 'Submitted', is_hidden: true } }) : flag()])
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/staff/flags?status=all')

    await user.click(await screen.findByRole('button', { name: 'Hide report' }))
    const restore = await screen.findByRole('button', { name: 'Show report to the public again' })
    await waitFor(() => expect(restore).toBeEnabled())
  })

  it('shows why a decision was refused', async () => {
    mockBackend(ADMIN, (path) => {
      if (path === '/api/issues/flags/1/review/') return jsonResponse(400, { detail: 'This flag has already been reviewed.' })
      if (path === '/api/issues/flags/') return page([flag()])
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/staff/flags')

    await user.click(await screen.findByRole('button', { name: 'Dismiss flag' }))
    expect(await screen.findByText('This flag has already been reviewed.')).toBeInTheDocument()
  })

  it('is not offered to municipality staff', async () => {
    mockBackend(STAFF)
    renderApp('/staff/flags')

    expect(await screen.findByText('Only District Admins and the Superadmin review flags.')).toBeInTheDocument()
    const nav = screen.getByRole('navigation', { name: 'Workspace pages' })
    expect(within(nav).queryByRole('link', { name: /Flags/ })).not.toBeInTheDocument()
  })
})

describe('Reopen requests', () => {
  it('approves a request with remarks', async () => {
    let decided = false
    const fetchMock = mockBackend(ADMIN, (path, request) => {
      if (path === '/api/issues/reopen-requests/9/review/' && request.method === 'PATCH') {
        decided = true
        return reopenRequest({ status: 'Approved' })
      }
      if (path === '/api/issues/reopen-requests/') return page(decided ? [] : [reopenRequest()])
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/staff/reopen-requests')

    expect(await screen.findByRole('link', { name: 'Broken streetlight' })).toHaveAttribute('href', '/staff/issues/6')
    expect(screen.getByText('“The light went out again.”')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Remarks/), 'Sending the team back.')
    await user.click(screen.getByRole('button', { name: 'Approve and reopen' }))

    expect(await screen.findByText('"Broken streetlight" is reopened and back under review.')).toBeInTheDocument()
    expect(calls(fetchMock, 'PATCH', '/api/issues/reopen-requests/9/review/')[0][1]?.body).toBe(JSON.stringify({ status: 'Approved', review_remarks: 'Sending the team back.' }))
    expect(await screen.findByText('No requests are waiting for a decision.')).toBeInTheDocument()
  })

  it('shows decided requests when chosen', async () => {
    mockBackend(ADMIN, (path, _request, url) => {
      if (path === '/api/issues/reopen-requests/') {
        return page(url.searchParams.get('status') === 'Rejected'
          ? [reopenRequest({ status: 'Rejected', reviewed_by: { id: 30, full_name: 'Gita Admin', role: 'District Admin' }, reviewed_at: '2026-12-22T06:00:00Z', review_remarks: 'Fixed on 20 Dec.' })]
          : [])
      }
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/staff/reopen-requests')

    expect(await screen.findByText('No requests are waiting for a decision.')).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Status'), 'Rejected')
    expect(await screen.findByText('Remarks: Fixed on 20 Dec.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Reject' })).not.toBeInTheDocument()
  })
})

describe('Sidebar counts', () => {
  it('shows how many flags and requests wait, and updates after a decision', async () => {
    let pendingFlags = 2
    mockBackend(ADMIN, (path, request, url) => {
      if (path === '/api/issues/flags/1/review/' && request.method === 'PATCH') {
        pendingFlags = 1
        return flag({ status: 'Dismissed' })
      }
      if (path === '/api/issues/flags/') return url.searchParams.get('status') === 'Pending' ? page([flag()], pendingFlags) : page([])
      if (path === '/api/issues/reopen-requests/') return page([reopenRequest()], 1)
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/staff/flags')

    const nav = await screen.findByRole('navigation', { name: 'Workspace pages' })
    const flagsLink = within(nav).getByRole('link', { name: /^Flags/ })
    expect(await within(flagsLink).findByText('2 waiting for a decision')).toBeInTheDocument()
    expect(await within(within(nav).getByRole('link', { name: /^Reopen requests/ })).findByText('1 waiting for a decision')).toBeInTheDocument()

    await user.click(await screen.findByRole('button', { name: 'Dismiss flag' }))
    expect(await within(flagsLink).findByText('1 waiting for a decision')).toBeInTheDocument()
  })
})
