import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import i18n from '../i18n'
import type { AuthUser } from '../lib/auth'
import type { IssueComment, PublicIssueDetail } from '../lib/types'
import { jsonResponse, makeIssueDetail, makeUser, mockApi, page, type MockRequest, type MockResult } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

const ME = makeUser({ id: 7 })

function comment(id: number, user: number, content: string, edited = false): IssueComment {
  return {
    id, issue: 5, user, content,
    created_at: '2026-12-12T06:00:00Z',
    updated_at: edited ? '2026-12-12T08:00:00Z' : '2026-12-12T06:00:00Z',
  }
}

interface Options {
  user?: AuthUser | null
  issue?: Partial<PublicIssueDetail>
  comments?: IssueComment[]
  /** Answers for the action endpoints, by method and path. */
  answer?: (path: string, request: MockRequest) => MockResult | undefined
}

function mockBackend({ user = ME, issue = {}, comments = [comment(1, 3, 'Same problem on our lane.'), comment(2, 7, 'It got worse after the rain.', true)], answer }: Options = {}) {
  return mockApi((url, request) => {
    const path = url.pathname
    const answered = answer?.(path, request)
    if (answered !== undefined) return answered
    if (path === '/api/auth/csrf/') return { csrfToken: 'token' }
    if (path === '/api/auth/profile/') return user ?? jsonResponse(401, { detail: 'Not logged in.' })
    if (path === '/api/auth/refresh/') return jsonResponse(401, { detail: 'No refresh token.' })
    if (path === '/api/issues/5/') return makeIssueDetail({ id: 5, title: 'Blocked drain', upvote_count: 2, ...issue })
    if (path === '/api/issues/5/images/') return page([])
    if (path === '/api/issues/5/status-history/') return []
    if (path === '/api/issues/5/comments/' && request.method === 'GET') return page(comments)
    return jsonResponse(404, { detail: 'Not found.' })
  })
}

function calls(fetchMock: ReturnType<typeof mockApi>, method: string, path: string) {
  return fetchMock.mock.calls.filter(([input, init]) => (init?.method ?? 'GET') === method && new URL(String(input), 'http://localhost').pathname === path)
}

async function openReport() {
  return screen.findByRole('heading', { level: 1, name: 'Blocked drain' })
}

describe('Support and follow', () => {
  it('lets a resident support a report and take it back', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({
      answer: (path, request) => {
        if (path === '/api/issues/5/vote/') return jsonResponse(201, { vote_type: 'Up', upvote_count: 3, downvote_count: 0 })
        if (path === '/api/issues/5/unvote/' && request.method === 'DELETE') return { detail: 'Vote removed successfully.' }
        return undefined
      },
    })
    renderApp('/issues/5')
    await openReport()

    const support = await screen.findByRole('button', { name: 'Support' })
    expect(support).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('2 people support this report')).toBeInTheDocument()

    await user.click(support)
    expect(await screen.findByRole('button', { name: 'Supported' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('3 people support this report')).toBeInTheDocument()
    expect(JSON.parse(String(calls(fetchMock, 'POST', '/api/issues/5/vote/')[0][1]?.body))).toEqual({ vote_type: 'Up' })

    await user.click(screen.getByRole('button', { name: 'Supported' }))
    expect(await screen.findByRole('button', { name: 'Support' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByText('2 people support this report')).toBeInTheDocument()
  })

  it('shows a report the resident already supports and follows', async () => {
    mockBackend({ issue: { user_vote: 'Up', is_subscribed: true } })
    renderApp('/issues/5')

    expect(await screen.findByRole('button', { name: 'Supported' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Following' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('follows and unfollows a report', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({
      answer: (path, request) => {
        if (path === '/api/issues/5/subscribe/') return jsonResponse(201, {})
        if (path === '/api/issues/5/unsubscribe/' && request.method === 'DELETE') return new Response(null, { status: 204 })
        return undefined
      },
    })
    renderApp('/issues/5')

    await user.click(await screen.findByRole('button', { name: 'Follow' }))
    await user.click(await screen.findByRole('button', { name: 'Following' }))

    expect(await screen.findByRole('button', { name: 'Follow' })).toHaveAttribute('aria-pressed', 'false')
    expect(calls(fetchMock, 'POST', '/api/issues/5/subscribe/')).toHaveLength(1)
    expect(calls(fetchMock, 'DELETE', '/api/issues/5/unsubscribe/')).toHaveLength(1)
  })

  it('tells reporters they will hear about their own report, without a Follow button or flag link', async () => {
    mockBackend({ issue: { is_reporter: true } })
    renderApp('/issues/5')

    expect(await screen.findByText('You reported this. You will be notified when it changes.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Follow' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Report a problem with this report' })).not.toBeInTheDocument()
  })

  it('shows the backend’s reason when an action fails', async () => {
    const user = userEvent.setup()
    mockBackend({ answer: (path) => (path === '/api/issues/5/vote/' ? jsonResponse(400, { detail: 'This issue is hidden and cannot be interacted with.' }) : undefined) })
    renderApp('/issues/5')

    await user.click(await screen.findByRole('button', { name: 'Support' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('This issue is hidden and cannot be interacted with.')
    expect(screen.getByRole('button', { name: 'Support' })).toHaveAttribute('aria-pressed', 'false')
  })

  it('asks guests to log in, and brings them back to the report', async () => {
    const user = userEvent.setup()
    mockBackend({ user: null })
    renderApp('/issues/5')
    await openReport()

    expect(screen.getByText('2 people support this report')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Support' })).not.toBeInTheDocument()
    expect(await screen.findByText('Same problem on our lane.')).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Add a comment' })).not.toBeInTheDocument()

    await user.click(screen.getAllByRole('link', { name: 'Log in' }).find((link) => link.closest('main'))!)
    expect(await screen.findByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument()
  })

  it('shows staff the counts and comments but no buttons', async () => {
    mockBackend({ user: makeUser({ id: 9, role: 'Municipality Staff' }) })
    renderApp('/issues/5')

    expect(await screen.findByText('Same problem on our lane.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Support' })).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Add a comment' })).not.toBeInTheDocument()
    expect(screen.queryByText(/Log in to/)).not.toBeInTheDocument()
  })
})

describe('Hidden reports', () => {
  it('tells the reporter their report is hidden and offers no actions', async () => {
    mockBackend({ issue: { is_reporter: true, is_hidden: true } })
    renderApp('/issues/5')

    expect(await screen.findByText('This report has been hidden by an administrator')).toBeInTheDocument()
    expect(screen.getByText('2 people support this report')).toBeInTheDocument()
    expect(await screen.findByText('Same problem on our lane.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Support' })).not.toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Add a comment' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Report a problem with this report' })).not.toBeInTheDocument()
    // Their own comments can still be edited or deleted.
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
  })

  it('shows no notice on a visible report', async () => {
    mockBackend()
    renderApp('/issues/5')

    await screen.findByRole('button', { name: 'Support' })
    expect(screen.queryByText('This report has been hidden by an administrator')).not.toBeInTheDocument()
  })
})

describe('Comments', () => {
  it('lists comments oldest first, naming only the reader’s own', async () => {
    mockBackend()
    renderApp('/issues/5')

    const section = (await screen.findByRole('heading', { name: /^Comments/ })).closest('section')!
    const items = await within(section).findAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(within(items[0]).getByText('Resident')).toBeInTheDocument()
    expect(within(items[0]).queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()
    expect(within(items[1]).getByText('You')).toBeInTheDocument()
    expect(within(items[1]).getByText(/edited/)).toBeInTheDocument()
    expect(within(items[1]).getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(within(section).getByText('2 comments')).toBeInTheDocument()
  })

  it('posts a comment and adds it to the list', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({
      comments: [],
      answer: (path, request) => (path === '/api/issues/5/comments/' && request.method === 'POST' ? jsonResponse(201, comment(9, 7, 'Thanks for reporting.')) : undefined),
    })
    renderApp('/issues/5')
    expect(await screen.findByText('No comments yet.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Post comment' }))
    expect(screen.getByText('Write a comment first.')).toBeInTheDocument()

    await user.type(screen.getByRole('textbox', { name: 'Add a comment' }), '  Thanks for reporting.  ')
    await user.click(screen.getByRole('button', { name: 'Post comment' }))

    expect(await screen.findByText('Thanks for reporting.')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Add a comment' })).toHaveValue('')
    expect(JSON.parse(String(calls(fetchMock, 'POST', '/api/issues/5/comments/')[0][1]?.body))).toEqual({ content: 'Thanks for reporting.' })
  })

  it('edits the reader’s own comment', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({
      answer: (path, request) => (path === '/api/issues/comments/2/' && request.method === 'PATCH' ? comment(2, 7, 'Fixed now, thanks!', true) : undefined),
    })
    renderApp('/issues/5')

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    const box = screen.getByRole('textbox', { name: 'Edit your comment' })
    expect(box).toHaveFocus()
    await user.clear(box)
    await user.type(box, 'Fixed now, thanks!')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Fixed now, thanks!')).toBeInTheDocument()
    expect(screen.queryByText('It got worse after the rain.')).not.toBeInTheDocument()
    expect(calls(fetchMock, 'PATCH', '/api/issues/comments/2/')).toHaveLength(1)
  })

  it('asks before deleting the reader’s own comment', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({
      answer: (path, request) => (path === '/api/issues/comments/2/' && request.method === 'DELETE' ? new Response(null, { status: 204 }) : undefined),
    })
    renderApp('/issues/5')

    await user.click(await screen.findByRole('button', { name: 'Delete' }))
    expect(screen.getByText('Delete this comment?')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(calls(fetchMock, 'DELETE', '/api/issues/comments/2/')).toHaveLength(0)

    await user.click(screen.getByRole('button', { name: 'Delete' }))
    await user.click(screen.getByRole('button', { name: 'Yes, delete' }))

    await waitFor(() => expect(screen.queryByText('It got worse after the rain.')).not.toBeInTheDocument())
    expect(screen.getByText('1 comment')).toBeInTheDocument()
  })
})

describe('Flagging', () => {
  it('sends a reason and details to administrators', async () => {
    const user = userEvent.setup()
    const fetchMock = mockBackend({ answer: (path) => (path === '/api/issues/5/flag/' ? jsonResponse(201, {}) : undefined) })
    renderApp('/issues/5')

    await user.click(await screen.findByRole('button', { name: 'Report a problem with this report' }))
    await user.click(screen.getByRole('button', { name: 'Send to administrators' }))
    expect(screen.getByText('Choose what is wrong.')).toBeInTheDocument()

    await user.click(screen.getByRole('radio', { name: 'Already reported' }))
    await user.type(screen.getByRole('textbox', { name: /More details/ }), 'Same as No. 0003')
    await user.click(screen.getByRole('button', { name: 'Send to administrators' }))

    expect(await screen.findByText('Thanks. An administrator will review this report.')).toBeInTheDocument()
    expect(JSON.parse(String(calls(fetchMock, 'POST', '/api/issues/5/flag/')[0][1]?.body))).toEqual({ reason: 'Duplicate', details: 'Same as No. 0003' })
  })

  it('says so when the resident already flagged the report', async () => {
    mockBackend({ issue: { has_flagged: true } })
    renderApp('/issues/5')

    expect(await screen.findByText('You reported a problem with this report. An administrator will review it.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Report a problem with this report' })).not.toBeInTheDocument()
  })
})

describe('In Nepali', () => {
  it('shows the actions and comments in Nepali', async () => {
    await i18n.changeLanguage('ne')
    mockBackend()
    renderApp('/issues/5')

    expect(await screen.findByRole('button', { name: 'समर्थन गर्नुहोस्' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'पछ्याउनुहोस्' })).toBeInTheDocument()
    expect(await screen.findByText('बासिन्दा')).toBeInTheDocument()
    expect(screen.getByText('२ टिप्पणी')).toBeInTheDocument()
  })
})
