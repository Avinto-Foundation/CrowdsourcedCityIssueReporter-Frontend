import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import { guestAuth, jsonResponse, mockApi, page, type MockRequest } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

const LINK = '/reset-password?uid=MTI&token=set-abc123'

/** A guest visitor; the reset confirm endpoint answers with `answer`. Returns the requests it received. */
function mockConfirm(answer: () => unknown = () => ({ message: 'Your password has been reset successfully.' })) {
  const sent: MockRequest[] = []
  mockApi((url, request) => {
    if (url.pathname === '/api/auth/password-reset/confirm/') {
      sent.push(request)
      return answer()
    }
    return guestAuth(url) ?? page([])
  })
  return sent
}

async function fillAndSubmit(password: string, confirm: string) {
  const user = userEvent.setup({ delay: null })
  if (password) await user.type(screen.getByLabelText('New password'), password)
  if (confirm) await user.type(screen.getByLabelText('Confirm new password'), confirm)
  await user.click(screen.getByRole('button', { name: 'Change password' }))
  return user
}

describe('ResetPasswordPage', () => {
  it('checks the new password before sending anything', async () => {
    const sent = mockConfirm()
    renderApp(LINK)

    await fillAndSubmit('', '')
    expect(screen.getByLabelText('New password')).toHaveAccessibleDescription('Enter your password.')
    expect(screen.getByLabelText('New password')).toHaveFocus()
    expect(screen.getByLabelText('Confirm new password')).toHaveAccessibleDescription('Enter your password again.')

    await fillAndSubmit('valley-pass-2026', 'valley-pass-2027')
    expect(screen.getByLabelText('Confirm new password')).toHaveAccessibleDescription('The passwords do not match.')
    expect(sent).toHaveLength(0)
  })

  it('changes the password with the uid and token from the link', async () => {
    const sent = mockConfirm()
    renderApp(LINK)

    await fillAndSubmit('valley-pass-2026', 'valley-pass-2026')

    expect(await screen.findByRole('heading', { level: 1, name: 'Your password has been changed' })).toBeInTheDocument()
    expect(screen.getByText("You've been logged out on all your devices. Log in with your new password.")).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
    expect(sent).toEqual([
      expect.objectContaining({
        method: 'POST',
        body: { uid: 'MTI', token: 'set-abc123', new_password: 'valley-pass-2026', confirm_new_password: 'valley-pass-2026' },
      }),
    ])
  })

  it('shows a password the backend rejects next to the field, in the reader’s language', async () => {
    mockConfirm(() => jsonResponse(400, { new_password: ['This password is too common.'] }))
    renderApp(LINK)

    await fillAndSubmit('password123', 'password123')

    const field = await screen.findByLabelText('New password')
    expect(await screen.findByText('This password is too common. Choose a less predictable one.')).toBeInTheDocument()
    expect(field).toHaveAccessibleDescription('This password is too common. Choose a less predictable one.')
    expect(field).toHaveFocus()
  })

  it('asks for a new link when the link has expired or was used', async () => {
    mockConfirm(() => jsonResponse(400, { detail: ['Invalid or expired password reset link. Please request a new one.'] }))
    renderApp(LINK)

    await fillAndSubmit('valley-pass-2026', 'valley-pass-2026')

    expect(await screen.findByRole('heading', { level: 1, name: 'This link has expired or was already used' })).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Get a new link' })).toHaveAttribute('href', '/forgot-password')
  })

  it('asks for a new link when the uid or token is missing', () => {
    const sent = mockConfirm()
    renderApp('/reset-password?token=set-abc123')

    expect(screen.getByRole('heading', { level: 1, name: 'This link is incomplete' })).toBeInTheDocument()
    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: 'Get a new link' })).toHaveAttribute('href', '/forgot-password')
    expect(sent).toHaveLength(0)
  })
})
