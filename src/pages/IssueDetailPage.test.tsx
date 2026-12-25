import { screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import i18n from '../i18n'
import type { IssueImage, PublicIssueDetail, StatusHistoryEntry } from '../lib/types'
import { guestAuth, jsonResponse, makeIssue, mockApi, page, type MockResult } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

const issue: PublicIssueDetail = {
  ...makeIssue({
    id: 5,
    title: 'Blocked drain on Jawalakhel road',
    description: 'Water collects after every rain.\nThe drain cover is broken.',
    status: 'In Progress',
    upvote_count: 3,
    created_at: '2026-12-10T06:00:00Z',
    updated_at: '2026-12-20T06:00:00Z',
  }),
  user_vote: null,
}

function photo(id: number, type: IssueImage['image_type']): IssueImage {
  return { id, issue: 5, uploaded_by: 4, file_name: `${id}.jpg`, content_type: 'image/jpeg', image_type: type, uploaded_at: '2026-12-10T06:00:00Z' }
}

function change(id: number, from: StatusHistoryEntry['previous_status'], to: StatusHistoryEntry['new_status'], entryType: StatusHistoryEntry['entry_type'] = 'Status Change'): StatusHistoryEntry {
  return { id, previous_status: from, new_status: to, entry_type: entryType, created_at: `2026-12-${10 + id}T06:00:00Z` }
}

const history = [
  change(1, 'Submitted', 'Under Review'),
  change(2, 'Under Review', 'Assigned'),
  change(3, 'Assigned', 'In Progress'),
  change(4, 'In Progress', 'Resolved'),
  change(5, 'Resolved', 'Resolved', 'Reopen Rejected'),
  change(6, 'Resolved', 'In Progress'),
]

interface Answers {
  issue?: MockResult
  images?: MockResult
  history?: MockResult
}

function mockBackend(answers: Answers = {}) {
  return mockApi((url) => {
    const auth = guestAuth(url)
    if (auth) return auth
    if (url.pathname === '/api/issues/5/') return answers.issue ?? issue
    if (url.pathname === '/api/issues/5/images/') return answers.images ?? page([photo(31, 'Reporter'), photo(32, 'Reporter'), photo(40, 'Progress')])
    if (url.pathname === '/api/issues/5/status-history/') return answers.history ?? history
    return jsonResponse(404, { detail: 'Not found.' })
  })
}

describe('IssueDetailPage', () => {
  it('shows the report with its number, status, place and description', async () => {
    mockBackend()
    renderApp('/issues/5')

    const title = await screen.findByRole('heading', { level: 1, name: 'Blocked drain on Jawalakhel road' })
    const header = title.closest('header')!
    expect(within(header).getByText('No. 0005')).toBeInTheDocument()
    expect(within(header).getByText('In Progress')).toBeInTheDocument()

    const facts = header.querySelector('dl')!
    expect(within(facts).getByText('Road Damage')).toBeInTheDocument()
    expect(within(facts).getByText('Kathmandu Metropolitan City, ward 10, Kathmandu district')).toBeInTheDocument()
    expect(screen.getByText(/Water collects after every rain\./)).toHaveTextContent('The drain cover is broken.')
    expect(screen.getByText('3 people support this report')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All issues' })).toHaveAttribute('href', '/issues')
  })

  it('shows the reporter photos and the progress photos separately', async () => {
    mockBackend()
    renderApp('/issues/5')

    const fromReport = await screen.findByRole('heading', { name: 'From the report' })
    const reporterList = fromReport.parentElement!
    expect(within(reporterList).getAllByRole('img')).toHaveLength(2)
    expect(within(reporterList).getByRole('img', { name: 'Photo 1 of the reported issue: Blocked drain on Jawalakhel road' })).toHaveAttribute('src', '/api/issues/images/31/')
    expect(within(reporterList).getAllByRole('link')[0]).toHaveAttribute('href', '/api/issues/images/31/')

    const progressList = screen.getByRole('heading', { name: 'Progress photos from municipal staff' }).parentElement!
    expect(within(progressList).getByRole('img', { name: 'Progress photo 1: Blocked drain on Jawalakhel road' })).toHaveAttribute('src', '/api/issues/images/40/')
  })

  it('says when a report has no photos', async () => {
    mockBackend({ images: page([]) })
    renderApp('/issues/5')

    expect(await screen.findByText('No photos were added to this report.')).toBeInTheDocument()
  })

  it('shows every step the report has reached, oldest first', async () => {
    mockBackend()
    renderApp('/issues/5')

    const timeline = (await screen.findByRole('heading', { name: 'Progress' })).closest('section')!
    const steps = await within(timeline).findAllByRole('listitem')
    expect(steps.map((step) => step.querySelector('p')?.textContent)).toEqual([
      'Submitted',
      'Under Review',
      'Assigned',
      'In Progress',
      'Resolved',
      'Reopening request declined',
      'In ProgressReopened',
    ])
    // Submission uses the report's own date; dates follow the BS calendar by default.
    expect(within(steps[0]).getByText('24 Mangsir 2083, 11:45')).toHaveAttribute('datetime', '2026-12-10T06:00:00Z')
  })

  it('shows a not-found page for a missing or hidden report', async () => {
    mockBackend({ issue: jsonResponse(404, { detail: 'No Issue matches the given query.' }) })
    renderApp('/issues/5')

    expect(await screen.findByRole('heading', { level: 1, name: 'Report not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'All issues' })).toHaveAttribute('href', '/issues')
  })

  it('treats an address that is not a report number as not found, without asking the backend', async () => {
    const fetchMock = mockBackend()
    renderApp('/issues/abc')

    expect(screen.getByRole('heading', { level: 1, name: 'Report not found' })).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/issues/abc'))).toBe(false)
  })

  it('shows an error when the report cannot be loaded', async () => {
    mockBackend({ issue: jsonResponse(500, { detail: 'Server error' }) })
    renderApp('/issues/5')

    expect(await screen.findByRole('alert')).toHaveTextContent('This report could not be loaded. Please try again later.')
  })

  it('still shows the report when its progress cannot be loaded', async () => {
    mockBackend({ history: jsonResponse(500, { detail: 'Server error' }) })
    renderApp('/issues/5')

    expect(await screen.findByText('The progress could not be loaded. Please try again later.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Blocked drain on Jawalakhel road' })).toBeInTheDocument()
  })

  it('shows the report in Nepali', async () => {
    await i18n.changeLanguage('ne')
    mockBackend()
    renderApp('/issues/5')

    expect(await screen.findByText('दर्ता नं. ०००५')).toBeInTheDocument()
    expect(screen.getByText('काठमाडौं महानगरपालिका, वडा नं. १०, काठमाडौं जिल्ला')).toBeInTheDocument()
    expect(screen.getByText('३ जनाले यो रिपोर्टलाई समर्थन गरेका छन्')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'प्रगति' })).toBeInTheDocument()
  })
})
