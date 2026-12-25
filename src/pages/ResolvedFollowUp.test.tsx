import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import i18n from '../i18n'
import type { AuthUser } from '../lib/auth'
import type { PublicIssueDetail } from '../lib/types'
import { jsonResponse, makeIssueDetail, makeUser, mockApi, page, type MockRequest, type MockResult } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

// Two days ahead, so the reopen window is still open.
const LATER = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString()
const EARLIER = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

interface Options {
  user?: AuthUser | null
  issue?: Partial<PublicIssueDetail>
  answer?: (path: string, request: MockRequest) => MockResult | undefined
}

function mockBackend({ user = makeUser({ id: 7 }), issue = {}, answer }: Options = {}) {
  return mockApi((url, request) => {
    const path = url.pathname
    const answered = answer?.(path, request)
    if (answered !== undefined) return answered
    if (path === '/api/auth/csrf/') return { csrfToken: 'token' }
    if (path === '/api/auth/profile/') return user ?? jsonResponse(401, { detail: 'Not logged in.' })
    if (path === '/api/auth/refresh/') return jsonResponse(401, { detail: 'No refresh token.' })
    if (path === '/api/issues/notifications/unread-count/') return { unread_count: 0 }
    if (path === '/api/issues/5/') {
      return makeIssueDetail({ id: 5, title: 'Blocked drain', status: 'Resolved', is_reporter: true, reopen_deadline: LATER, ...issue })
    }
    if (path === '/api/issues/5/status-history/') return []
    return page([])
  })
}

function calls(fetchMock: ReturnType<typeof mockApi>, method: string, path: string) {
  return fetchMock.mock.calls.filter(([input, init]) => (init?.method ?? 'GET') === method && new URL(String(input), 'http://localhost').pathname === path)
}

async function openReport() {
  await screen.findByRole('heading', { level: 1, name: 'Blocked drain' })
}

describe('Reopen request', () => {
  it('lets the reporter ask for a resolved report to be reopened', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({ answer: (path) => (path === '/api/issues/5/reopen/' ? jsonResponse(201, { id: 1, status: 'Pending' }) : undefined) })
    renderApp('/issues/5')
    await openReport()

    expect(screen.getByRole('heading', { level: 2, name: 'Is it fixed?' })).toBeInTheDocument()
    expect(screen.getByText(/You can ask for this report to be reopened until/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Ask to reopen' }))

    // A reason is required.
    await user.click(screen.getByRole('button', { name: 'Send request' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Say why it needs reopening.')
    expect(screen.getByRole('textbox', { name: 'Why does it need reopening?' })).toHaveFocus()
    expect(calls(fetchMock, 'POST', '/api/issues/5/reopen/')).toHaveLength(0)

    await user.type(screen.getByRole('textbox', { name: 'Why does it need reopening?' }), 'Water is pooling again.')
    await user.click(screen.getByRole('button', { name: 'Send request' }))

    expect(await screen.findByText(/Your reopening request was sent/)).toBeInTheDocument()
    expect(JSON.parse(String(calls(fetchMock, 'POST', '/api/issues/5/reopen/')[0][1]?.body))).toEqual({ reason: 'Water is pooling again.' })
  })

  it('says a request is pending instead of offering another', async () => {
    mockBackend({ issue: { has_pending_reopen_request: true } })
    renderApp('/issues/5')
    await openReport()

    expect(screen.getByText(/Your reopening request was sent/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ask to reopen' })).not.toBeInTheDocument()
  })

  it('says when the time to ask has ended', async () => {
    mockBackend({ issue: { reopen_deadline: EARLIER } })
    renderApp('/issues/5')
    await openReport()

    expect(screen.getByText(/The time to ask for reopening ended on/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ask to reopen' })).not.toBeInTheDocument()
  })

  it('shows the backend message when a request is refused', async () => {
    const user = userEvent.setup()
    mockBackend({ answer: (path) => (path === '/api/issues/5/reopen/' ? jsonResponse(400, { detail: 'A reopening request is already pending.' }) : undefined) })
    renderApp('/issues/5')
    await openReport()

    await user.click(screen.getByRole('button', { name: 'Ask to reopen' }))
    await user.type(screen.getByRole('textbox', { name: 'Why does it need reopening?' }), 'Still broken.')
    await user.click(screen.getByRole('button', { name: 'Send request' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('A reopening request is already pending.')
  })

  it('is not offered on a closed report, but feedback is', async () => {
    mockBackend({ issue: { status: 'Closed', reopen_deadline: null } })
    renderApp('/issues/5')
    await openReport()

    expect(screen.queryByRole('button', { name: 'Ask to reopen' })).not.toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'How well was it fixed?' })).toBeInTheDocument()
  })
})

describe('Feedback', () => {
  it('requires a rating and sends it with the comment', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({ answer: (path) => (path === '/api/issues/5/feedback/' ? jsonResponse(201, { id: 1, rating: 4 }) : undefined) })
    renderApp('/issues/5')
    await openReport()

    await user.click(screen.getByRole('button', { name: 'Send feedback' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a rating.')
    expect(screen.getByRole('radio', { name: '1 star, Poor' })).toHaveFocus()

    await user.click(screen.getByRole('radio', { name: '4 stars, Very good' }))
    expect(screen.getByText('Very good')).toBeInTheDocument()
    await user.type(screen.getByRole('textbox', { name: 'Anything to add? (optional)' }), 'Fixed within a week.')
    await user.click(screen.getByRole('button', { name: 'Send feedback' }))

    expect(await screen.findByText('Thanks for your feedback.')).toBeInTheDocument()
    expect(JSON.parse(String(calls(fetchMock, 'POST', '/api/issues/5/feedback/')[0][1]?.body))).toEqual({ rating: 4, comment: 'Fixed within a week.' })
  })

  it('thanks a reporter who already gave feedback', async () => {
    mockBackend({ issue: { has_given_feedback: true } })
    renderApp('/issues/5')
    await openReport()

    expect(screen.getByText('You gave feedback on this report. Thank you.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send feedback' })).not.toBeInTheDocument()
  })
})

describe('Who sees it', () => {
  it.each([
    ['another resident', { is_reporter: false, reopen_deadline: null }, makeUser({ id: 9 })],
    ['a guest', { is_reporter: false, reopen_deadline: null }, null],
    ['staff', { is_reporter: false, reopen_deadline: null }, makeUser({ id: 2, role: 'District Admin' })],
    ['the reporter of an open report', { status: 'In Progress' as const, reopen_deadline: null }, makeUser({ id: 7 })],
    ['the reporter of a hidden report', { is_hidden: true }, makeUser({ id: 7 })],
  ])('is not shown to %s', async (_who, issue, user) => {
    mockBackend({ issue, user })
    renderApp('/issues/5')
    await openReport()

    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Is it fixed?' })).not.toBeInTheDocument())
  })
})

describe('Nepali', () => {
  it('shows the panel in Nepali', async () => {
    await i18n.changeLanguage('ne')
    mockBackend()
    renderApp('/issues/5')
    await openReport()

    expect(screen.getByRole('heading', { level: 2, name: 'के यो समाधान भयो?' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: '४ तारा, धेरै राम्रो' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'फेरि खोल्न अनुरोध गर्नुहोस्' })).toBeInTheDocument()
  })
})
