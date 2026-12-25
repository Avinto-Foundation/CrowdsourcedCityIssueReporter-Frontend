import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'

import App from './App'
import { mockEmptyApi } from './test/mockApi'

function renderAt(path: string) {
  mockEmptyApi()

  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('App routes', () => {
  it('shows the homepage at /', () => {
    renderAt('/')

    expect(screen.getByRole('heading', { level: 1, name: 'Report what needs fixing in your neighbourhood.' })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
  })

  it('shows the issue list at /issues', () => {
    renderAt('/issues')

    expect(screen.getByRole('heading', { level: 1, name: 'Browse issues' })).toBeInTheDocument()
  })

  it('shows a coming-soon page at /map', () => {
    renderAt('/map')

    expect(screen.getByRole('heading', { level: 1, name: 'Coming soon' })).toBeInTheDocument()
  })

  it('sends guests from /report to log in', async () => {
    renderAt('/report')

    expect(await screen.findByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument()
  })

  it.each([['/login', 'Log in'], ['/register', 'Create an account']])('shows the account page at %s', (path, heading) => {
    renderAt(path)

    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
  })

  it('shows a not-found page for unknown routes inside the layout', () => {
    renderAt('/does-not-exist')

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toBeInTheDocument()
  })
})
