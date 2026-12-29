import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import i18n from '../i18n'
import type { Dashboard, ManagedUser } from '../lib/admin'
import type { AuthUser } from '../lib/auth'
import { jsonResponse, makeUser, mockApi, page, type MockRequest, type MockResult } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

const STAFF = makeUser({ id: 20, username: 'hari', full_name: 'Hari Staff', role: 'Municipality Staff' })
const ADMIN = makeUser({ id: 30, username: 'gita', full_name: 'Gita Admin', role: 'District Admin' })
const SUPERADMIN = makeUser({ id: 1, username: 'root', full_name: 'Sumena Superadmin', role: 'Superadmin' })

const DASHBOARD: Dashboard = {
  total_issues: 12,
  status_counts: { Submitted: 3, 'Under Review': 1, Assigned: 2, 'In Progress': 1, Resolved: 4, Closed: 1 },
  priority_counts: { Low: 2, Medium: 6, High: 3, Urgent: 1 },
  most_affected_areas: {
    wards: [{ ward_id: 4, ward_number: 10, municipality_name: 'Kathmandu Metropolitan City', district_name: 'Kathmandu', total_issues: 5, open_issues: 3 }],
    municipalities: [{ municipality_id: 1, municipality_name: 'Kathmandu Metropolitan City', district_name: 'Kathmandu', total_issues: 9, open_issues: 5 }],
  },
  resolution: {
    resolved_issues: 5,
    open_issues: 7,
    resolution_rate: 41.7,
    timed_resolutions: 5,
    average_resolution_hours: 60,
    fastest_resolution_hours: 5.5,
    slowest_resolution_hours: 240,
    open_over_7_days: 4,
    open_over_30_days: 1,
    longest_waiting: [{ id: 3, title: 'Broken streetlight', status: 'Submitted', priority: 'High', days_open: 40 }],
    by_category: [
      { id: 1, category__category_name_en: 'Water Supply', category__category_name_ne: 'खानेपानी आपूर्ति', total_issues: 2, resolved_issues: 1, resolution_rate: 50, average_resolution_hours: 12 },
      { id: 2, category__category_name_en: 'Roads and Footpaths', category__category_name_ne: 'सडक र पैदलमार्ग', total_issues: 10, resolved_issues: 4, resolution_rate: 40, average_resolution_hours: null },
    ],
    by_municipality: [
      { id: 1, ward__municipality__municipality_name: 'Kathmandu Metropolitan City', total_issues: 12, resolved_issues: 5, resolution_rate: 41.7, average_resolution_hours: 60 },
    ],
  },
  feedback: { total_feedback: 3, rated_feedback: 2, average_rating: 4.5 },
}

const MUNICIPALITIES = [
  { id: 1, district: 1, district_name: 'Kathmandu', district_name_ne: 'काठमाडौं', municipality_name: 'Kathmandu Metropolitan City', municipality_name_ne: 'काठमाडौं महानगरपालिका' },
  { id: 2, district: 1, district_name: 'Kathmandu', district_name_ne: 'काठमाडौं', municipality_name: 'Kirtipur Municipality', municipality_name_ne: 'कीर्तिपुर नगरपालिका' },
]

function account(overrides: Partial<ManagedUser>): ManagedUser {
  return {
    id: 40,
    username: 'maya',
    full_name: 'Maya Gurung',
    email: 'maya@example.com',
    phone_number: '',
    role_name: 'Municipality Staff',
    district_name: 'Kathmandu',
    municipality_name: 'Kathmandu Metropolitan City',
    is_active: true,
    date_joined: '2026-12-01T06:00:00Z',
    ...overrides,
  }
}

const ACCOUNTS = [
  account({ id: 1, username: 'root', full_name: 'Sumena Superadmin', email: 'root@example.com', role_name: 'Superadmin', district_name: null, municipality_name: null }),
  account({ id: 30, username: 'gita', full_name: 'Gita Admin', email: 'gita@example.com', role_name: 'District Admin', municipality_name: null }),
  account({}),
  account({ id: 41, username: 'bikash', full_name: 'Bikash Rai', email: 'bikash@example.com', is_active: false }),
  account({ id: 7, username: 'sita', full_name: 'Sita Shrestha', email: 'sita@example.com', role_name: 'Registered User', district_name: null, municipality_name: null }),
]

function mockBackend(user: AuthUser | null, answer?: (path: string, request: MockRequest, url: URL) => MockResult | undefined) {
  return mockApi((url, request) => {
    const path = url.pathname
    const answered = answer?.(path, request, url)
    if (answered !== undefined) return answered
    if (path === '/api/auth/csrf/') return { csrfToken: 'token' }
    if (path === '/api/auth/profile/') return user ?? jsonResponse(401, { detail: 'Not logged in.' })
    if (path === '/api/auth/refresh/') return jsonResponse(401, { detail: 'No refresh token.' })
    if (path === '/api/issues/notifications/unread-count/') return { unread_count: 0 }
    if (path === '/api/issues/dashboard/') return DASHBOARD
    if (path === '/api/geography/municipalities/') return page(url.searchParams.get('district_id') === '1' || !url.searchParams.get('district_id') ? MUNICIPALITIES : [])
    if (path === '/api/geography/districts/') return page([{ id: 1, district_name: 'Kathmandu', district_name_ne: 'काठमाडौं' }, { id: 2, district_name: 'Lalitpur', district_name_ne: 'ललितपुर' }])
    if (path === '/api/auth/manage-users/') return page(user?.role === 'Superadmin' ? ACCOUNTS : ACCOUNTS.filter((item) => item.role_name === 'Municipality Staff'))
    return page([])
  })
}

function calls(fetchMock: ReturnType<typeof mockApi>, method: string, path: string) {
  return fetchMock.mock.calls.filter(([input, init]) => (init?.method ?? 'GET') === method && new URL(String(input), 'http://localhost').pathname === path)
}

function lastUrl(fetchMock: ReturnType<typeof mockApi>, path: string): URL {
  const found = calls(fetchMock, 'GET', path).at(-1)
  return new URL(String(found?.[0]), 'http://localhost')
}

describe('Staff workspace sidebar', () => {
  it('gives municipality staff the dashboard and their reports, but not staff accounts', async () => {
    mockBackend(STAFF)
    renderApp('/staff/reports')

    const nav = await screen.findByRole('navigation', { name: 'Workspace pages' })
    expect(within(nav).getByRole('link', { name: 'Reports' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Dashboard' })).toHaveAttribute('href', '/staff')
    expect(within(nav).queryByRole('link', { name: 'Staff accounts' })).not.toBeInTheDocument()
    const site = screen.getByRole('navigation', { name: 'Public site' })
    expect(within(site).getByRole('link', { name: 'Browse issues' })).toHaveAttribute('href', '/issues')
    expect(within(site).getByRole('link', { name: 'Explore map' })).toHaveAttribute('href', '/map')
    // The workspace replaces the public header and footer.
    expect(screen.queryByRole('navigation', { name: 'Primary navigation' })).not.toBeInTheDocument()
    expect(screen.getByText('Municipality staff')).toBeInTheDocument()
  })

  it('gives admins staff accounts too, and keeps Reports marked on a report', async () => {
    mockBackend(ADMIN, (path) => (path.startsWith('/api/issues/') && path !== '/api/issues/notifications/unread-count/' ? jsonResponse(404, { detail: 'Not found.' }) : undefined))
    renderApp('/staff/issues/5')

    const nav = await screen.findByRole('navigation', { name: 'Workspace pages' })
    expect(within(nav).getByRole('link', { name: 'Staff accounts' })).toHaveAttribute('href', '/staff/accounts')
    expect(within(nav).getByRole('link', { name: 'Reports' })).toHaveClass('text-teal')
  })

  it('opens and closes the menu on small screens', async () => {
    mockBackend(STAFF)
    const user = userEvent.setup()
    renderApp('/staff')

    const open = await screen.findByRole('button', { name: 'Open workspace menu' })
    expect(screen.getAllByRole('navigation', { name: 'Workspace pages' })).toHaveLength(1)
    await user.click(open)
    expect(open).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getAllByRole('navigation', { name: 'Workspace pages' })).toHaveLength(2)
    await user.keyboard('{Escape}')
    expect(screen.getAllByRole('navigation', { name: 'Workspace pages' })).toHaveLength(1)
  })

  it('sends staff to their dashboard after logging in', async () => {
    let loggedIn = false
    mockBackend(null, (path, request) => {
      if (path === '/api/auth/login/' && request.method === 'POST') {
        loggedIn = true
        return { message: 'ok', user: ADMIN }
      }
      if (path === '/api/auth/profile/' && loggedIn) return ADMIN
      return undefined
    })
    const user = userEvent.setup()
    renderApp('/login')

    await user.type(await screen.findByLabelText('Email or username'), 'gita')
    await user.type(screen.getByLabelText('Password'), 'secret-password')
    await user.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })

  it('keeps staff in the same frame on public pages', async () => {
    mockBackend(STAFF)
    renderApp('/issues')

    const site = await screen.findByRole('navigation', { name: 'Public site' })
    expect(within(site).getByRole('link', { name: 'Browse issues' })).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByRole('banner', { name: /./ })).not.toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Primary navigation' })).not.toBeInTheDocument()
    expect(within(screen.getByRole('navigation', { name: 'Workspace pages' })).getByRole('link', { name: 'Notifications' })).toHaveAttribute('href', '/notifications')
  })

  it('keeps the same sidebar when moving between workspace and public pages', async () => {
    mockBackend(ADMIN)
    const user = userEvent.setup()
    renderApp('/staff')

    const nav = await screen.findByRole('navigation', { name: 'Workspace pages' })
    await user.click(within(nav).getByRole('link', { name: 'Notifications' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Notifications' })).toBeInTheDocument()
    // The very same sidebar, not a rebuilt copy.
    expect(screen.getByRole('navigation', { name: 'Workspace pages' })).toBe(nav)
    await user.click(within(nav).getByRole('link', { name: 'Dashboard' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Workspace pages' })).toBe(nav)
  })

  it('takes staff from the home page to their dashboard', async () => {
    mockBackend(ADMIN)
    renderApp('/')

    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
  })

  it('still shows residents the public site', async () => {
    mockBackend(makeUser())
    renderApp('/issues')

    expect(await screen.findByRole('navigation', { name: 'Primary navigation' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: 'Workspace pages' })).not.toBeInTheDocument()
  })
})

describe('Dashboard', () => {
  it('shows the headline figures, charts and tables', async () => {
    const fetchMock = mockBackend(ADMIN)
    renderApp('/staff')

    expect(await screen.findByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getByText('Figures for the reports in your district.')).toBeInTheDocument()

    const reports = await screen.findByText('Reports', { selector: 'dt' })
    expect(reports.nextElementSibling).toHaveTextContent('12')
    expect(screen.getByText('Average time to resolve').nextElementSibling).toHaveTextContent('2.5 days')
    expect(screen.getByText('Fastest 5.5 hours, slowest 10 days')).toBeInTheDocument()
    expect(screen.getByText('4 open over 7 days, 1 over 30')).toBeInTheDocument()

    // Each chart is a table whose rows carry the numbers as text.
    const status = screen.getByRole('table', { name: 'Reports by status' })
    expect(within(status).getByRole('row', { name: 'Resolved 4' })).toBeInTheDocument()
    const categories = within(screen.getByRole('table', { name: 'Reports by category' })).getAllByRole('row').slice(1)
    expect(categories.map((row) => row.textContent)).toEqual(['Roads and Footpaths10', 'Water Supply2'])
    expect(within(screen.getByRole('table', { name: 'Most affected wards' })).getByText('Kathmandu Metropolitan City, ward 10')).toBeInTheDocument()

    const byCategory = screen.getByRole('table', { name: 'Resolution by category' })
    expect(within(byCategory).getByRole('row', { name: /Water Supply 2 1 50% 12 hours/ })).toBeInTheDocument()
    expect(within(byCategory).getByRole('row', { name: /Roads and Footpaths 10 4 40% –/ })).toBeInTheDocument()

    expect(screen.getByText('4.5 out of 5')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Broken streetlight/ })).toHaveAttribute('href', '/staff/issues/3')
    expect(screen.getByText('Open 40 days')).toBeInTheDocument()
    expect(lastUrl(fetchMock, '/api/issues/dashboard/').searchParams.get('period')).toBe('all')
  })

  it('loads the figures for the period chosen', async () => {
    const fetchMock = mockBackend(STAFF)
    const user = userEvent.setup()
    renderApp('/staff')

    await screen.findByRole('table', { name: 'Reports by status' })
    await user.selectOptions(screen.getByLabelText('Period'), 'This month')

    await waitFor(() => expect(lastUrl(fetchMock, '/api/issues/dashboard/').searchParams.get('period')).toBe('month'))
  })

  it('checks custom dates before loading them', async () => {
    const fetchMock = mockBackend(ADMIN)
    const user = userEvent.setup()
    renderApp('/staff')

    await screen.findByRole('table', { name: 'Reports by status' })
    await user.selectOptions(screen.getByLabelText('Period'), 'Choose dates')
    await user.click(screen.getByRole('button', { name: 'Show figures' }))
    expect(screen.getByText('Choose both dates.')).toBeInTheDocument()

    await user.type(screen.getByLabelText('From'), '2026-12-20')
    await user.type(screen.getByLabelText('To'), '2026-12-01')
    await user.click(screen.getByRole('button', { name: 'Show figures' }))
    expect(screen.getByText('The first date must not be after the second.')).toBeInTheDocument()

    await user.clear(screen.getByLabelText('To'))
    await user.type(screen.getByLabelText('To'), '2026-12-25')
    await user.click(screen.getByRole('button', { name: 'Show figures' }))

    await waitFor(() => expect(lastUrl(fetchMock, '/api/issues/dashboard/').searchParams.get('period')).toBe('custom'))
    const url = lastUrl(fetchMock, '/api/issues/dashboard/')
    expect(url.searchParams.get('start_date')).toBe('2026-12-20')
    expect(url.searchParams.get('end_date')).toBe('2026-12-25')
  })

  it('shows place and category names in Nepali', async () => {
    await i18n.changeLanguage('ne')
    mockBackend(ADMIN)
    renderApp('/staff')

    const municipalities = await screen.findByRole('table', { name: 'सबैभन्दा प्रभावित नगरपालिकाहरू' })
    expect(await within(municipalities).findByText('काठमाडौं महानगरपालिका')).toBeInTheDocument()
    expect(screen.getByRole('table', { name: 'वर्गअनुसार उजुरीहरू' })).toHaveTextContent('सडक र पैदलमार्ग')
    await i18n.changeLanguage('en')
  })

  it('says when there are no reports in the period', async () => {
    mockBackend(ADMIN, (path) => (path === '/api/issues/dashboard/' ? { ...DASHBOARD, total_issues: 0 } : undefined))
    renderApp('/staff')

    expect(await screen.findByText('There are no reports in this period.')).toBeInTheDocument()
  })
})

describe('Staff accounts', () => {
  it('lists staff for the superadmin and filters by role, status and search', async () => {
    mockBackend(SUPERADMIN)
    const user = userEvent.setup()
    renderApp('/staff/accounts')

    expect(await screen.findByRole('heading', { level: 2, name: '3 accounts' })).toBeInTheDocument()
    expect(screen.getByText('Gita Admin')).toBeInTheDocument()
    expect(screen.queryByText('Sita Shrestha')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Create staff account' })).toHaveAttribute('href', '/staff/accounts/new')

    await user.selectOptions(screen.getByLabelText('Role'), 'Every account')
    expect(screen.getByRole('heading', { level: 2, name: '5 accounts' })).toBeInTheDocument()
    // The superadmin cannot suspend their own account.
    const own = screen.getByText('(you)').closest('li') as HTMLElement
    expect(within(own).queryByRole('button')).not.toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Status'), 'Suspended')
    expect(screen.getByRole('heading', { level: 2, name: '1 account' })).toBeInTheDocument()
    expect(screen.getByText('Bikash Rai')).toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText('Status'), 'Active or suspended')
    await user.type(screen.getByLabelText('Search by name, username or email'), 'GITA@')
    expect(screen.getByRole('heading', { level: 2, name: '1 account' })).toBeInTheDocument()
  })

  it('suspends an account after asking', async () => {
    const fetchMock = mockBackend(ADMIN, (path, request) => (path === '/api/auth/manage-users/40/status/' && request.method === 'PATCH' ? { message: 'ok' } : undefined))
    const user = userEvent.setup()
    renderApp('/staff/accounts')

    const row = (await screen.findByText('Maya Gurung')).closest('li') as HTMLElement
    // District admins only see their staff, with no role filter or create button.
    expect(screen.queryByLabelText('Role')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Create staff account' })).not.toBeInTheDocument()

    await user.click(within(row).getByRole('button', { name: 'Suspend' }))
    expect(within(row).getByText('Suspend Maya Gurung? They will not be able to log in.')).toBeInTheDocument()
    await user.click(within(row).getByRole('button', { name: 'Yes, suspend' }))

    expect(await within(row).findByText('Suspended')).toBeInTheDocument()
    expect(within(row).getByRole('button', { name: 'Reactivate' })).toBeInTheDocument()
    const patches = calls(fetchMock, 'PATCH', '/api/auth/manage-users/40/status/')
    expect(JSON.parse(String(patches[0][1]?.body))).toEqual({ is_active: false })
  })

  it('shows why a change was refused', async () => {
    mockBackend(ADMIN, (path, request) => (path === '/api/auth/manage-users/41/status/' && request.method === 'PATCH' ? jsonResponse(404, { detail: 'No User matches the given query.' }) : undefined))
    const user = userEvent.setup()
    renderApp('/staff/accounts')

    const row = (await screen.findByText('Bikash Rai')).closest('li') as HTMLElement
    await user.click(within(row).getByRole('button', { name: 'Reactivate' }))
    await user.click(within(row).getByRole('button', { name: 'Yes, reactivate' }))

    expect(await within(row).findByText('No User matches the given query.')).toBeInTheDocument()
    expect(within(row).getByText('Suspended')).toBeInTheDocument()
  })

  it('is not offered to municipality staff', async () => {
    mockBackend(STAFF)
    renderApp('/staff/accounts')

    expect(await screen.findByRole('heading', { level: 1, name: 'This page is for administrators' })).toBeInTheDocument()
  })
})

describe('Creating a staff account', () => {
  async function fillCommon(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText('Full name'), 'Maya Gurung')
    await user.type(screen.getByLabelText('Email address'), 'maya@example.com')
    await user.type(screen.getByLabelText('Username'), 'maya')
    await user.type(screen.getByLabelText('Starting password'), 'Valley-2026!')
    await user.type(screen.getByLabelText('Confirm password'), 'Valley-2026!')
  }

  /** Choose from a list once its options have loaded. */
  async function choose(user: ReturnType<typeof userEvent.setup>, label: string, option: string) {
    await screen.findByRole('option', { name: option })
    await user.selectOptions(screen.getByLabelText(label), option)
  }

  it('creates a municipality staff account', async () => {
    const fetchMock = mockBackend(SUPERADMIN, (path, request) =>
      path === '/api/auth/create-staff/' && request.method === 'POST' ? { message: 'Created.', user: { id: 50, email: 'maya@example.com' } } : undefined)
    const user = userEvent.setup()
    renderApp('/staff/accounts/new')

    expect(await screen.findByRole('heading', { level: 1, name: 'Create a staff account' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByText('Choose a district.')).toBeInTheDocument()
    expect(screen.getByText('Choose a municipality.')).toBeInTheDocument()
    expect(calls(fetchMock, 'POST', '/api/auth/create-staff/')).toHaveLength(0)

    await choose(user, 'District', 'Kathmandu')
    await choose(user, 'Municipality', 'Kirtipur Municipality')
    await fillCommon(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Account created' })).toBeInTheDocument()
    expect(screen.getByText(/A verification email has been sent to maya@example.com/)).toBeInTheDocument()
    const body = JSON.parse(String(calls(fetchMock, 'POST', '/api/auth/create-staff/')[0][1]?.body))
    expect(body).toMatchObject({ role_name: 'Municipality Staff', district: 1, municipality: 2, username: 'maya', full_name: 'Maya Gurung' })
  })

  it('creates a district admin without a municipality', async () => {
    const fetchMock = mockBackend(SUPERADMIN, (path, request) =>
      path === '/api/auth/create-staff/' && request.method === 'POST' ? { message: 'Created.', user: { id: 51, email: 'maya@example.com' } } : undefined)
    const user = userEvent.setup()
    renderApp('/staff/accounts/new')

    await user.click(await screen.findByRole('radio', { name: /District administrator/ }))
    expect(screen.queryByLabelText('Municipality')).not.toBeInTheDocument()
    await choose(user, 'District', 'Lalitpur')
    await fillCommon(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    await screen.findByRole('heading', { level: 1, name: 'Account created' })
    const body = JSON.parse(String(calls(fetchMock, 'POST', '/api/auth/create-staff/')[0][1]?.body))
    expect(body).toMatchObject({ role_name: 'District Admin', district: 2, municipality: null })
  })

  it('shows the backend’s field errors', async () => {
    mockBackend(SUPERADMIN, (path, request) =>
      path === '/api/auth/create-staff/' && request.method === 'POST' ? jsonResponse(400, { email: ['user with this email already exists.'] }) : undefined)
    const user = userEvent.setup()
    renderApp('/staff/accounts/new')

    await choose(user, 'District', 'Kathmandu')
    await choose(user, 'Municipality', 'Kathmandu Metropolitan City')
    await fillCommon(user)
    await user.click(screen.getByRole('button', { name: 'Create account' }))

    const email = screen.getByLabelText('Email address')
    await waitFor(() => expect(email).toHaveAccessibleDescription('An account with this email address already exists.'))
    expect(email).toHaveFocus()
  })

  it('is for the superadmin only', async () => {
    mockBackend(ADMIN)
    renderApp('/staff/accounts/new')

    expect(await screen.findByText('Only the superadmin can create staff accounts.')).toBeInTheDocument()
  })
})
