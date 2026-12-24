import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import i18n from '../i18n'
import { guestAuth, jsonResponse, mockApi, page, type MockRequest } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

/** A guest visitor; the reset request endpoint answers with `answer`. Returns the requests it received. */
function mockResetRequest(answer: () => unknown = () => ({ message: 'sent' })) {
  const sent: MockRequest[] = []
  mockApi((url, request) => {
    if (url.pathname === '/api/auth/password-reset/') {
      sent.push(request)
      return answer()
    }
    return guestAuth(url) ?? page([])
  })
  return sent
}

describe('ForgotPasswordPage', () => {
  it('asks for a valid email address before sending anything', async () => {
    const sent = mockResetRequest()
    renderApp('/forgot-password')
    const user = userEvent.setup({ delay: null })

    await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    const field = screen.getByLabelText('Email address')
    expect(field).toHaveAccessibleDescription('Enter your email address.')
    expect(field).toHaveFocus()

    await user.type(field, 'not-an-email')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(field).toHaveAccessibleDescription('Enter a valid email address, like name@example.com.')
    expect(sent).toHaveLength(0)
  })

  it('sends the reset link and says where it went', async () => {
    const sent = mockResetRequest()
    renderApp('/forgot-password')
    const user = userEvent.setup({ delay: null })

    await user.type(screen.getByLabelText('Email address'), '  sita@example.com ')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Check your email' })).toBeInTheDocument()
    expect(screen.getByText(/If an account uses sita@example.com, we've sent it a link/)).toBeInTheDocument()
    expect(sent).toEqual([expect.objectContaining({ method: 'POST', body: { email: 'sita@example.com' } })])
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Go to login' })).toHaveAttribute('href', '/login')
  })

  it('goes back to the form, with the address filled in, to send it again', async () => {
    mockResetRequest()
    renderApp('/forgot-password')
    const user = userEvent.setup({ delay: null })

    await user.type(screen.getByLabelText('Email address'), 'sita@example.com')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))
    await user.click(await screen.findByRole('button', { name: 'Send it again' }))

    expect(screen.getByRole('heading', { level: 1, name: 'Forgot your password?' })).toBeInTheDocument()
    expect(screen.getByLabelText('Email address')).toHaveValue('sita@example.com')
  })

  it('explains a server problem in an alert', async () => {
    mockResetRequest(() => jsonResponse(500, { detail: 'Server error.' }))
    renderApp('/forgot-password')
    const user = userEvent.setup({ delay: null })

    await user.type(screen.getByLabelText('Email address'), 'sita@example.com')
    await user.click(screen.getByRole('button', { name: 'Send reset link' }))

    expect(await screen.findByText('Something went wrong on our side. Please try again in a moment.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Forgot your password?' })).toBeInTheDocument()
  })

  it('links back to the login page and is in Nepali when the interface is', async () => {
    await i18n.changeLanguage('ne')
    mockResetRequest()
    renderApp('/forgot-password')

    expect(screen.getByRole('heading', { level: 1, name: 'पासवर्ड बिर्सनुभयो?' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'रिसेट लिङ्क पठाउनुहोस्' })).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'लग इन' })).toHaveAttribute('href', '/login')
  })
})
