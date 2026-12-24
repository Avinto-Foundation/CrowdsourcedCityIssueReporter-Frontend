import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import i18n from '../i18n'
import { guestAuth, jsonResponse, makeUser, mockApi, page, type MockRequest } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

type LoginAnswer = (request: MockRequest) => unknown

/** A guest visitor; the login endpoint answers with `answer`. */
function mockLogin(answer: LoginAnswer) {
  const sent: { path: string; request: MockRequest }[] = []
  mockApi((url, request) => {
    sent.push({ path: url.pathname, request })
    if (url.pathname === '/api/auth/login/') return answer(request)
    if (url.pathname === '/api/auth/resend-verification/') return { message: 'sent' }
    return guestAuth(url) ?? page([])
  })
  return sent
}

async function fillAndSubmit(loginName: string, password: string) {
  const user = userEvent.setup({ delay: null })
  if (loginName) await user.type(screen.getByLabelText('Email or username'), loginName)
  if (password) await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: 'Log in' }))
  return user
}

describe('LoginPage', () => {
  it('asks for both fields before sending anything', async () => {
    const sent = mockLogin(() => ({}))
    renderApp('/login')

    await fillAndSubmit('', '')

    const loginField = screen.getByLabelText('Email or username')
    expect(loginField).toHaveAccessibleDescription('Enter your email address or username.')
    expect(loginField).toHaveAttribute('aria-invalid', 'true')
    expect(loginField).toHaveFocus()
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.')
    expect(sent.some((entry) => entry.path === '/api/auth/login/')).toBe(false)
  })

  it('logs in, goes to the home page and shows the user in the header', async () => {
    const sent = mockLogin(() => ({ message: 'Login successful.', user: makeUser({ role: 'Registered User' }) }))
    renderApp('/login')

    await fillAndSubmit('  sita@example.com ', 'valley-pass-2026')

    expect(await screen.findByRole('heading', { level: 1, name: 'Report what needs fixing in your neighbourhood.' })).toBeInTheDocument()
    const header = screen.getByRole('banner')
    expect(within(header).getAllByText('Sita Shrestha')[0]).toBeInTheDocument()
    expect(within(header).getAllByRole('button', { name: 'Log out' })[0]).toBeInTheDocument()
    expect(within(header).queryByRole('link', { name: 'Log in' })).not.toBeInTheDocument()
    expect(sent.find((entry) => entry.path === '/api/auth/login/')?.request.body).toEqual({ login: 'sita@example.com', password: 'valley-pass-2026' })
  })

  it('returns to the page that sent the user to log in', async () => {
    mockLogin(() => ({ message: 'Login successful.', user: makeUser() }))
    renderApp({ pathname: '/login', state: { from: '/report' } })

    await fillAndSubmit('sita', 'valley-pass-2026')

    expect(await screen.findByRole('heading', { level: 1, name: 'Coming soon' })).toBeInTheDocument()
  })

  it('ignores a return address outside the site', async () => {
    mockLogin(() => ({ message: 'Login successful.', user: makeUser() }))
    renderApp({ pathname: '/login', state: { from: '//evil.example.com' } })

    await fillAndSubmit('sita', 'valley-pass-2026')

    expect(await screen.findByRole('heading', { level: 1, name: 'Report what needs fixing in your neighbourhood.' })).toBeInTheDocument()
  })

  it('switches to the language the user chose when registering', async () => {
    mockLogin(() => ({ message: 'Login successful.', user: makeUser({ preferred_language: 'ne' }) }))
    renderApp('/login')

    await fillAndSubmit('sita', 'valley-pass-2026')

    await waitFor(() => expect(i18n.language).toBe('ne'))
    expect(document.documentElement.lang).toBe('ne')
  })

  it('explains wrong details and clears the password', async () => {
    mockLogin(() => jsonResponse(400, { non_field_errors: ['Invalid login credentials.'] }))
    renderApp('/login')

    await fillAndSubmit('sita', 'wrong-password')

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('The email, username or password is incorrect.')
    await waitFor(() => expect(alert).toHaveFocus())
    expect(screen.getByLabelText('Password')).toHaveValue('')
    expect(screen.getByLabelText('Email or username')).toHaveValue('sita')
  })

  it('offers to resend the verification email for an unverified account', async () => {
    const sent = mockLogin(() => jsonResponse(403, { detail: 'Please verify your email address before logging in.', email_verification_required: true }))
    renderApp('/login')

    const user = await fillAndSubmit('sita@example.com', 'valley-pass-2026')

    expect(await screen.findByText(/Please verify your email address before logging in/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Resend verification email' }))

    expect(await screen.findByRole('status')).toHaveTextContent('a new verification link is on its way')
    expect(sent.find((entry) => entry.path === '/api/auth/resend-verification/')?.request.body).toEqual({ email: 'sita@example.com' })
  })

  it('asks for the email address to resend to when the user logged in with a username', async () => {
    const sent = mockLogin(() => jsonResponse(403, { detail: 'Please verify your email address before logging in.', email_verification_required: true }))
    renderApp('/login')

    const user = await fillAndSubmit('sita', 'valley-pass-2026')
    const form = await screen.findByRole('form', { name: 'Resend verification email' })

    await user.click(within(form).getByRole('button', { name: 'Resend verification email' }))
    expect(within(form).getByLabelText('Email address')).toHaveAccessibleDescription('Enter your email address.')

    await user.type(within(form).getByLabelText('Email address'), 'sita@example.com')
    await user.click(within(form).getByRole('button', { name: 'Resend verification email' }))

    expect(await within(form).findByRole('status')).toBeInTheDocument()
    expect(sent.find((entry) => entry.path === '/api/auth/resend-verification/')?.request.body).toEqual({ email: 'sita@example.com' })
  })

  it('explains when the backend cannot be reached', async () => {
    mockLogin(() => {
      throw new TypeError('Failed to fetch')
    })
    renderApp('/login')

    await fillAndSubmit('sita', 'valley-pass-2026')

    expect(await screen.findByRole('alert')).toHaveTextContent("We couldn't reach Civic Valley.")
  })

  it('shows the password when asked', async () => {
    mockLogin(() => ({}))
    renderApp('/login')
    const user = userEvent.setup({ delay: null })

    await user.type(screen.getByLabelText('Password'), 'secret')
    const toggle = screen.getByRole('button', { name: 'Show Password' })
    expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password')

    await user.click(toggle)

    expect(toggle).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text')
  })

  it('sends a logged-in user straight to the home page', async () => {
    mockApi((url) => (url.pathname === '/api/auth/profile/' ? makeUser() : guestAuth(url) ?? page([])))
    renderApp('/login')

    expect(await screen.findByRole('heading', { level: 1, name: 'Report what needs fixing in your neighbourhood.' })).toBeInTheDocument()
  })

  it('keeps the side illustration hidden from screen readers', () => {
    mockLogin(() => ({}))
    renderApp('/login')

    expect(screen.queryByRole('img', { name: /Illustration of the Kathmandu Valley/ })).not.toBeInTheDocument()
  })

  it('links to registration and password recovery', () => {
    mockLogin(() => ({}))
    renderApp('/login')

    expect(screen.getByRole('link', { name: 'Create an account' })).toHaveAttribute('href', '/register')
    expect(screen.getByRole('link', { name: 'Forgot your password?' })).toHaveAttribute('href', '/forgot-password')
  })
})
