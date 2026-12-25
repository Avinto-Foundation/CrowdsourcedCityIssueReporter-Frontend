import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import i18n from '../i18n'
import type { AuthUser } from '../lib/auth'
import type { IssueNotification } from '../lib/types'
import { jsonResponse, makeIssueDetail, makeUser, mockApi, page, type MockRequest, type MockResult } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

function notification(id: number, issue: number, message: string, isRead = false): IssueNotification {
  return { id, issue, recipient: 7, message, is_read: isRead, created_at: '2026-12-12T06:00:00Z' }
}

const STATUS = notification(12, 3, 'Your issue #3 "Blocked drain" changed from Submitted to Under Review.')
const COMMENT = notification(11, 3, 'New comment on your issue #3 "Blocked drain".')
const SUBMITTED = notification(10, 3, 'Your issue #3 "Blocked drain" has been submitted.', true)

interface Options {
  user?: AuthUser | null
  unread?: number
  pages?: Record<number, { results: IssueNotification[]; count: number }>
  answer?: (path: string, request: MockRequest) => MockResult | undefined
}

function mockBackend({ user = makeUser({ id: 7 }), unread = 2, pages = { 1: { results: [STATUS, COMMENT, SUBMITTED], count: 3 } }, answer }: Options = {}) {
  return mockApi((url, request) => {
    const path = url.pathname
    const answered = answer?.(path, request)
    if (answered !== undefined) return answered
    if (path === '/api/auth/csrf/') return { csrfToken: 'token' }
    if (path === '/api/auth/profile/') return user ?? jsonResponse(401, { detail: 'Not logged in.' })
    if (path === '/api/auth/refresh/') return jsonResponse(401, { detail: 'No refresh token.' })
    if (path === '/api/issues/notifications/unread-count/') return { unread_count: unread }
    if (path === '/api/issues/notifications/') {
      const found = pages[Number(url.searchParams.get('page') ?? 1)]
      return found ? page(found.results, found.count) : jsonResponse(404, { detail: 'Invalid page.' })
    }
    if (path === '/api/issues/3/') return makeIssueDetail({ id: 3, title: 'Blocked drain' })
    if (path === '/api/issues/3/images/') return page([])
    if (path === '/api/issues/3/status-history/') return []
    if (path === '/api/issues/3/comments/') return page([])
    return page([])
  })
}

function calls(fetchMock: ReturnType<typeof mockApi>, method: string, path: string) {
  return fetchMock.mock.calls.filter(([input, init]) => (init?.method ?? 'GET') === method && new URL(String(input), 'http://localhost').pathname === path)
}

function bell() {
  const header = screen.getByRole('banner')
  return within(header).findByRole('link', { name: /^Notifications/ })
}

describe('Notification bell', () => {
  it('shows the unread count in the header for a signed-in user', async () => {
    mockBackend({ unread: 4 })
    renderApp('/')

    const link = await screen.findByRole('link', { name: 'Notifications, 4 unread' })
    expect(link).toHaveAttribute('href', '/notifications')
    expect(within(link).getByText('4')).toBeInTheDocument()
  })

  it('shows no badge when everything is read', async () => {
    mockBackend({ unread: 0 })
    renderApp('/')

    const link = await bell()
    expect(link).toHaveAccessibleName('Notifications')
    expect(link.textContent).toBe('')
  })

  it('caps a large count at 99+', async () => {
    mockBackend({ unread: 140 })
    renderApp('/')

    const link = await screen.findByRole('link', { name: 'Notifications, 140 unread' })
    expect(within(link).getByText('99+')).toBeInTheDocument()
  })

  it('is not shown to guests', async () => {
    const fetchMock = mockBackend({ user: null })
    renderApp('/')

    expect(await screen.findAllByRole('link', { name: 'Log in' })).not.toHaveLength(0)
    expect(screen.queryByRole('link', { name: /^Notifications/ })).not.toBeInTheDocument()
    expect(calls(fetchMock, 'GET', '/api/issues/notifications/unread-count/')).toHaveLength(0)
  })
})

describe('Notifications page', () => {
  it('sends guests to log in first', async () => {
    mockBackend({ user: null })
    renderApp('/notifications')

    expect(await screen.findByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument()
  })

  it('lists notifications newest first and marks the unread ones', async () => {
    mockBackend()
    renderApp('/notifications')

    expect(await screen.findByRole('heading', { level: 1, name: 'Notifications' })).toBeInTheDocument()
    const items = await screen.findAllByRole('listitem')
    expect(items).toHaveLength(3)
    expect(items[0]).toHaveTextContent('Unread: Your issue #3 "Blocked drain" changed from Submitted to Under Review.')
    expect(items[0]).toHaveTextContent('Report No. 0003')
    expect(items[2]).not.toHaveTextContent('Unread')
    expect(within(items[0]).getByRole('link')).toHaveAttribute('href', '/issues/3')
  })

  it('marks a notification read when it is opened', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({
      answer: (path) => (path === '/api/issues/notifications/12/read/' ? { ...STATUS, is_read: true } : undefined),
    })
    renderApp('/notifications')

    await user.click(await screen.findByRole('link', { name: /changed from Submitted to Under Review/ }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Blocked drain' })).toBeInTheDocument()
    await waitFor(() => expect(calls(fetchMock, 'PATCH', '/api/issues/notifications/12/read/')).toHaveLength(1))
  })

  it('does not mark an already read notification again', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend()
    renderApp('/notifications')

    await user.click(await screen.findByRole('link', { name: /has been submitted/ }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Blocked drain' })).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([input, init]) => init?.method === 'PATCH' && String(input).includes('/read/'))).toBe(false)
  })

  it('marks everything read and updates the bell', async () => {
    const user = userEvent.setup()
    let unread = 2
    const fetchMock = mockBackend({
      answer: (path) => {
        if (path === '/api/issues/notifications/unread-count/') return { unread_count: unread }
        if (path === '/api/issues/notifications/read-all/') {
          unread = 0
          return { marked_as_read: 2 }
        }
        return undefined
      },
    })
    renderApp('/notifications')

    expect(await screen.findByRole('link', { name: 'Notifications, 2 unread' })).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Mark all as read' }))

    await waitFor(() => expect(screen.queryByText(/^Unread/)).not.toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Mark all as read' })).not.toBeInTheDocument()
    expect(calls(fetchMock, 'PATCH', '/api/issues/notifications/read-all/')).toHaveLength(1)
    expect(await bell()).toHaveAccessibleName('Notifications')
  })

  it('loads more pages', async () => {
    const user = userEvent.setup()
    const older = notification(1, 3, 'Your issue #3 "Blocked drain" has been resolved.', true)
    mockBackend({ pages: { 1: { results: [STATUS, COMMENT], count: 3 }, 2: { results: [COMMENT, older], count: 3 } } })
    renderApp('/notifications')

    expect(await screen.findAllByRole('listitem')).toHaveLength(2)
    await user.click(screen.getByRole('button', { name: 'Load more' }))

    expect(await screen.findByText(/has been resolved/)).toBeInTheDocument()
    // A notification already shown is not repeated.
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument()
  })

  it('says when there are no notifications', async () => {
    mockBackend({ unread: 0, pages: { 1: { results: [], count: 0 } } })
    renderApp('/notifications')

    expect(await screen.findByRole('heading', { level: 2, name: 'No notifications yet' })).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Browse issues' })).toHaveAttribute('href', '/issues')
  })

  it('says when notifications cannot be loaded', async () => {
    mockBackend({ answer: (path) => (path === '/api/issues/notifications/' ? jsonResponse(500, { detail: 'Server error.' }) : undefined) })
    renderApp('/notifications')

    expect(await screen.findByText('Notifications could not be loaded. Please try again later.')).toBeInTheDocument()
  })

  it('shows the page in Nepali and explains the messages are in English', async () => {
    await i18n.changeLanguage('ne')
    mockBackend()
    renderApp('/notifications')

    expect(await screen.findByRole('heading', { level: 1, name: 'सूचनाहरू' })).toBeInTheDocument()
    expect(screen.getByText('सूचनाका सन्देशहरू हाललाई अङ्ग्रेजीमा मात्र देखाइन्छन्।')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'सूचनाहरू, २ नपढिएका' })).toBeInTheDocument()
    expect(screen.getAllByText('रिपोर्ट दर्ता नं. ०००३')).toHaveLength(3)
  })
})
