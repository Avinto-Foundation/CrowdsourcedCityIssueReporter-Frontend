import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import i18n from '../i18n'
import { guestAuth, jsonResponse, mockApi, page, type MockRequest } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

type VerifyAnswer = (token: string | null) => unknown

/** A guest visitor; the verify endpoint answers with `answer`. Returns the requests sent. */
function mockVerify(answer: VerifyAnswer) {
  const sent: { url: URL; request: MockRequest }[] = []
  mockApi((url, request) => {
    sent.push({ url, request })
    if (url.pathname === '/api/auth/verify-email/') return answer(url.searchParams.get('token'))
    if (url.pathname === '/api/auth/resend-verification/') return { message: 'sent' }
    return guestAuth(url) ?? page([])
  })
  return sent
}

const verifyCalls = (sent: { url: URL }[]) => sent.filter(({ url }) => url.pathname === '/api/auth/verify-email/')

describe('VerifyEmailPage', () => {
  it('verifies the email with the token from the link and offers to log in', async () => {
    const sent = mockVerify(() => ({ message: 'Your email address has been verified successfully.' }))
    renderApp('/verify-email?token=signed-token-123')

    expect(screen.getByRole('heading', { level: 1, name: 'Checking your link' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 1, name: 'Your email is verified' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Your email is verified')
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
    expect(verifyCalls(sent).map(({ url }) => url.searchParams.get('token'))).toContain('signed-token-123')
  })

  it('treats a link that was already used as verified', async () => {
    mockVerify(() => ({ message: 'Your email address is already verified.' }))
    renderApp('/verify-email?token=used-token')

    expect(await screen.findByRole('heading', { level: 1, name: 'Your email is verified' })).toBeInTheDocument()
  })

  it('explains an expired or invalid link and sends a new one', async () => {
    const sent = mockVerify(() =>
      jsonResponse(400, { detail: 'Invalid or expired verification link. Please request a new verification email.' }),
    )
    renderApp('/verify-email?token=expired-token')
    const user = userEvent.setup({ delay: null })

    expect(await screen.findByRole('heading', { level: 1, name: "This link has expired or isn't valid" })).toBeInTheDocument()
    expect(screen.getByText("Verification links work for 24 hours. Enter your email address and we'll send you a new one.")).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Resend verification email' }))
    expect(screen.getByLabelText('Email address')).toHaveAccessibleDescription('Enter your email address.')

    await user.type(screen.getByLabelText('Email address'), 'sita@example.com')
    await user.click(screen.getByRole('button', { name: 'Resend verification email' }))

    expect(await screen.findByText('If that email belongs to an unverified account, a new verification link is on its way.')).toBeInTheDocument()
    const resend = sent.find(({ url }) => url.pathname === '/api/auth/resend-verification/')
    expect(resend?.request).toMatchObject({ method: 'POST', body: { email: 'sita@example.com' } })
  })

  it('asks for a new link without calling the backend when the token is missing', async () => {
    const sent = mockVerify(() => ({ message: 'verified' }))
    renderApp('/verify-email')

    expect(screen.getByRole('heading', { level: 1, name: 'This link is incomplete' })).toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'Resend verification email' })).toBeInTheDocument()
    expect(verifyCalls(sent)).toHaveLength(0)
  })

  it('lets the user try again when the backend cannot be reached', async () => {
    let available = false
    mockVerify(() => (available ? { message: 'verified' } : jsonResponse(503, { detail: 'Service unavailable.' })))
    renderApp('/verify-email?token=signed-token-123')
    const user = userEvent.setup({ delay: null })

    expect(await screen.findByRole('heading', { level: 1, name: "We couldn't check your link" })).toBeInTheDocument()

    available = true
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Your email is verified' })).toBeInTheDocument()
  })

  it('shows the result in Nepali when the interface is in Nepali', async () => {
    await i18n.changeLanguage('ne')
    mockVerify(() => ({ message: 'verified' }))
    renderApp('/verify-email?token=signed-token-123')

    expect(await screen.findByRole('heading', { level: 1, name: 'तपाईंको इमेल प्रमाणित भयो' })).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'लग इन' })).toHaveAttribute('href', '/login')
  })
})
