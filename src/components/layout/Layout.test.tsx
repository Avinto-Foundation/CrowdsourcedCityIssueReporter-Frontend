import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it } from 'vitest'

import { LANGUAGE_STORAGE_KEY } from '../../i18n'
import { CALENDAR_STORAGE_KEY, PreferencesProvider } from '../../lib/preferences'
import { Layout } from './Layout'

function renderLayout(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <PreferencesProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="*" element={<p>Page content</p>} />
          </Route>
        </Routes>
      </PreferencesProvider>
    </MemoryRouter>,
  )
}

describe('Layout', () => {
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
    expect(within(nav).getByRole('link', { name: 'Explore Map' })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).getByRole('link', { name: 'Home' })).not.toHaveAttribute('aria-current')
    expect(within(nav).getByRole('link', { name: 'About Us' })).toHaveAttribute('href', '/#how-it-works')
    expect(screen.getAllByRole('link', { name: 'Report an Issue' })[0]).toHaveAttribute('href', '/report')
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

    await userEvent.click(within(mobileNav).getByRole('link', { name: 'Browse Issues' }))

    expect(screen.queryByRole('navigation', { name: 'Mobile navigation' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('has footer links and the Nepal Time note', () => {
    renderLayout()

    const footer = screen.getByRole('navigation', { name: 'Footer navigation' })
    expect(within(footer).getByRole('link', { name: 'Browse Issues' })).toHaveAttribute('href', '/issues')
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
