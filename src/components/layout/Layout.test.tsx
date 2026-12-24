import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'

import { LANGUAGE_STORAGE_KEY } from '../../i18n'
import { CALENDAR_STORAGE_KEY, PreferencesProvider } from '../../lib/preferences'
import { SessionProvider } from '../../lib/session'
import { guestAuth, makeUser, mockApi, mockEmptyApi, page, type MockRequest } from '../../test/mockApi'
import { Layout } from './Layout'

function renderLayout(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <PreferencesProvider>
        <SessionProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route path="*" element={<p>Page content</p>} />
            </Route>
          </Routes>
        </SessionProvider>
      </PreferencesProvider>
    </MemoryRouter>,
  )
}

describe('Layout', () => {
  beforeEach(() => {
    mockEmptyApi()
  })

  it('starts with a skip link to the main content', () => {
    renderLayout()

    const skip = screen.getByRole('link', { name: 'Skip to main content' })
    expect(skip).toHaveAttribute('href', '#main-content')
    expect(screen.getByRole('main')).toHaveAttribute('id', 'main-content')
    expect(screen.getByRole('main')).toHaveTextContent('Page content')
  })

  it('has the main navigation with the current page marked', () => {
    renderLayout('/map')

    const nav = screen.getByRole('navigation', { name: 'Primary navigation' })
    expect(within(nav).getByRole('link', { name: 'Explore map' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
    expect(within(nav).getByRole('link', { name: 'About us' })).toHaveAttribute('href', '/#how-it-works')
    expect(screen.getAllByRole('link', { name: 'Report an issue' })[0]).toHaveAttribute('href', '/report')
  })

  it('shows the platform name in both scripts beside the logo', async () => {
    renderLayout()
    const home = screen.getAllByRole('link').find((link) => link.getAttribute('href') === '/')!

    expect(home).toHaveTextContent('Civic Valley')
    expect(within(home).getByText('सिभिक भ्याली')).toHaveAttribute('lang', 'ne')

    const [group] = screen.getAllByRole('group', { name: 'Language' })
    await userEvent.click(within(group).getByRole('button', { name: 'नेपाली' }))
    expect(within(home).getByText('Civic Valley')).toHaveAttribute('lang', 'en')
  })

  it('switches language from the header and remembers it', async () => {
    renderLayout()

    const [group] = screen.getAllByRole('group', { name: 'Language' })
    await userEvent.click(within(group).getByRole('button', { name: 'नेपाली' }))

    expect(screen.getByRole('navigation', { name: 'मुख्य मेनु' })).toBeInTheDocument()
    expect(within(screen.getAllByRole('group', { name: 'भाषा' })[0]).getByRole('button', { name: 'नेपाली' })).toHaveAttribute('aria-pressed', 'true')
    expect(document.documentElement.lang).toBe('ne')
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('ne')
  })

  it('switches calendar from the header and remembers it', async () => {
    renderLayout()

    const [group] = screen.getAllByRole('group', { name: 'Calendar' })
    expect(within(group).getByRole('button', { name: 'BS' })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(within(group).getByRole('button', { name: 'AD' }))

    expect(within(group).getByRole('button', { name: 'AD' })).toHaveAttribute('aria-pressed', 'true')
    expect(window.localStorage.getItem(CALENDAR_STORAGE_KEY)).toBe('AD')
  })

  it('opens and closes the mobile menu', async () => {
    renderLayout()

    const toggle = screen.getByRole('button', { name: 'Open navigation menu' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument()

    await userEvent.click(toggle)

    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const mobileNav = screen.getByRole('navigation', { name: 'Mobile navigation' })

    await userEvent.click(within(mobileNav).getByRole('link', { name: 'Browse issues' }))

    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('has footer links and the Nepal Time note', () => {
    renderLayout()

    const footer = screen.getByRole('navigation', { name: 'Footer navigation' })
    expect(within(footer).getByRole('link', { name: 'Browse issues' })).toHaveAttribute('href', '/issues')
    expect(within(screen.getByRole('contentinfo')).getByText('Dates and times are shown in Nepal Time.')).toBeInTheDocument()
  })

  it('shows the language and calendar switches only once, in the header', () => {
    renderLayout()

    expect(screen.getAllByRole('group', { name: 'Language' })).toHaveLength(1)
    expect(screen.getAllByRole('group', { name: 'Calendar' })).toHaveLength(1)
    expect(within(screen.getByRole('banner')).getByRole('group', { name: 'Language' })).toBeInTheDocument()
    expect(within(screen.getByRole('contentinfo')).queryByRole('group')).not.toBeInTheDocument()
  })
})

describe('Layout account links', () => {
  it('shows the login link to guests once the session check is done', async () => {
    mockEmptyApi()
    renderLayout()

    const header = screen.getByRole('banner')
    expect(await within(header).findAllByRole('link', { name: 'Log in' })).not.toHaveLength(0)
    expect(within(header).queryByRole('button', { name: 'Log out' })).not.toBeInTheDocument()
  })

  it('does not flash the login link while checking who is logged in', async () => {
    mockApi((url) => (url.pathname === '/api/auth/profile/' ? makeUser() : guestAuth(url) ?? page([])))
    renderLayout()
    const header = screen.getByRole('banner')

    expect(within(header).queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument()
    expect(await within(header).findAllByRole('button', { name: 'Log out' })).not.toHaveLength(0)
    expect(within(header).queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument()
  })

  it('shows the logged-in user and logs out', async () => {
    const sent: { path: string; request: MockRequest }[] = []
    let loggedIn = true
    mockApi((url, request) => {
      sent.push({ path: url.pathname, request })
      if (url.pathname === '/api/auth/profile/' && loggedIn) return makeUser()
      if (url.pathname === '/api/auth/logout/') {
        loggedIn = false
        return { message: 'Logout successful.' }
      }
      return guestAuth(url) ?? page([])
    })
    renderLayout()
    const user = userEvent.setup({ delay: null })
    const header = screen.getByRole('banner')

    const [logout] = await within(header).findAllByRole('button', { name: 'Log out' })
    expect(within(header).getAllByText('Sita Shrestha')[0]).toBeInTheDocument()
    expect(within(header).queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument()

    await user.click(logout)

    expect(await within(header).findAllByRole('link', { name: 'Log in' })).not.toHaveLength(0)
    expect(sent.find((entry) => entry.path === '/api/auth/logout/')?.request.method).toBe('POST')
  })
})
