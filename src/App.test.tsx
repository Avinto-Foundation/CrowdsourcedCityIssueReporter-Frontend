import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it } from 'vitest'

import App from './App'
import { LANGUAGE_STORAGE_KEY } from './i18n'
import { CALENDAR_STORAGE_KEY } from './lib/preferences'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('App', () => {
  it('shows the home page in English by default', () => {
    renderAt('/')

    expect(screen.getByRole('heading', { name: 'Civic Valley' })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('en')
  })

  it('switches to Nepali and remembers the choice', async () => {
    renderAt('/')

    await userEvent.selectOptions(screen.getByLabelText('Language'), 'ne')

    expect(screen.getByRole('heading', { name: 'सिभिक भ्याली' })).toBeInTheDocument()
    expect(document.documentElement.lang).toBe('ne')
    expect(window.localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('ne')
  })

  it('uses Bikram Sambat by default and remembers a switch to AD', async () => {
    renderAt('/')

    expect(screen.getByLabelText('Calendar')).toHaveValue('BS')

    await userEvent.selectOptions(screen.getByLabelText('Calendar'), 'AD')

    expect(window.localStorage.getItem(CALENDAR_STORAGE_KEY)).toBe('AD')
  })

  it('shows a not-found page for unknown routes', () => {
    renderAt('/does-not-exist')

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to the home page' })).toHaveAttribute('href', '/')
  })
})
