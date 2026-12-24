import { screen, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'

import i18n from '../i18n'
import { guestAuth, jsonResponse, makeUser, mockApi, page, type MockRequest } from '../test/mockApi'
import { renderApp } from '../test/renderApp'

/** A guest visitor; the register endpoint answers with `answer`. */
function mockRegister(answer: (request: MockRequest) => unknown) {
  const sent: { path: string; request: MockRequest }[] = []
  mockApi((url, request) => {
    sent.push({ path: url.pathname, request })
    if (url.pathname === '/api/auth/register/') return answer(request)
    if (url.pathname === '/api/auth/resend-verification/') return { message: 'sent' }
    return guestAuth(url) ?? page([])
  })
  return sent
}

const created = () => jsonResponse(201, { message: 'Account created successfully.', email_verification_required: true, user: makeUser() })

interface Details {
  fullName?: string
  username?: string
  email?: string
  phone?: string
  password?: string
  confirm?: string
}

async function fillForm(user: UserEvent, details: Details = {}) {
  const values = {
    fullName: 'Sita Shrestha',
    username: 'sita',
    email: 'sita@example.com',
    phone: '',
    password: 'valley-pass-2026',
    confirm: details.password ?? 'valley-pass-2026',
    ...details,
  }
  if (values.fullName) await user.type(screen.getByLabelText('Full name'), values.fullName)
  if (values.username) await user.type(screen.getByLabelText('Username'), values.username)
  if (values.email) await user.type(screen.getByLabelText('Email address'), values.email)
  if (values.phone) await user.type(screen.getByLabelText(/^Phone number/), values.phone)
  if (values.password) await user.type(screen.getByLabelText('Password'), values.password)
  if (values.confirm) await user.type(screen.getByLabelText('Confirm password'), values.confirm)
}

const submit = (user: UserEvent) => user.click(screen.getByRole('button', { name: 'Create account' }))

describe('RegisterPage', () => {
  it('checks every required field before sending anything', async () => {
    const sent = mockRegister(created)
    renderApp('/register')
    const user = userEvent.setup({ delay: null })

    await submit(user)

    expect(screen.getByLabelText('Full name')).toHaveFocus()
    expect(screen.getByLabelText('Full name')).toHaveAccessibleDescription('Enter your full name.')
    expect(screen.getByLabelText('Username')).toHaveAccessibleDescription('Choose a username.')
    expect(screen.getByLabelText('Email address')).toHaveAccessibleDescription('Enter your email address.')
    expect(screen.getByLabelText('Password')).toHaveAccessibleDescription('Enter your password.')
    expect(screen.getByLabelText('Confirm password')).toHaveAccessibleDescription('Enter your password again.')
    expect(screen.getByLabelText(/^Phone number/)).not.toHaveAttribute('aria-invalid')
    expect(sent.some((entry) => entry.path === '/api/auth/register/')).toBe(false)
  })

  it.each<[string, Details, string, string]>([
    ['an invalid email', { email: 'sita@example' }, 'Email address', 'Enter a valid email address, like name@example.com.'],
    ['a username with spaces', { username: 'sita shrestha' }, 'Username', 'Use only letters, numbers and @ . + - _ in your username.'],
    ['letters in the phone number', { phone: '98-abc' }, 'Phone number (optional)', 'Enter a valid phone number using digits only.'],
    ['a short password', { password: 'short1' }, 'Password', 'Your password must be at least 8 characters.'],
    ['a numbers-only password', { password: '12345678901' }, 'Password', 'Your password cannot be only numbers.'],
    ['passwords that differ', { confirm: 'something-else' }, 'Confirm password', 'The passwords do not match.'],
  ])('rejects %s', async (_case, details, label, message) => {
    const sent = mockRegister(created)
    renderApp('/register')
    const user = userEvent.setup({ delay: null })

    await fillForm(user, details)
    await submit(user)

    expect(screen.getByLabelText(label)).toHaveAccessibleDescription(message)
    expect(screen.getByLabelText(label)).toHaveFocus()
    expect(sent.some((entry) => entry.path === '/api/auth/register/')).toBe(false)
  })

  it('moves focus to the first field with an error, in page order', async () => {
    mockRegister(created)
    renderApp('/register')
    const user = userEvent.setup({ delay: null })

    await fillForm(user, { username: 'sita shrestha', email: 'sita@example', password: 'short1' })
    await submit(user)

    expect(screen.getByLabelText('Email address')).toHaveFocus()
    expect(screen.getByLabelText('Username')).toHaveAttribute('aria-invalid', 'true')
    expect(screen.getByLabelText('Password')).toHaveAttribute('aria-invalid', 'true')
  })

  it('creates the account and explains the verification email', async () => {
    const sent = mockRegister(created)
    renderApp('/register')
    const user = userEvent.setup({ delay: null })

    await fillForm(user, { fullName: '  Sita Shrestha ', email: ' sita@example.com ', phone: '9841234567' })
    await submit(user)

    expect(await screen.findByRole('heading', { level: 1, name: 'Check your email' })).toBeInTheDocument()
    expect(screen.getByText("We've sent a verification link to sita@example.com.")).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Go to login' })).toHaveAttribute('href', '/login')
    expect(sent.find((entry) => entry.path === '/api/auth/register/')?.request.body).toEqual({
      full_name: 'Sita Shrestha',
      username: 'sita',
      email: 'sita@example.com',
      phone_number: '9841234567',
      preferred_language: 'en',
      password: 'valley-pass-2026',
      password_confirm: 'valley-pass-2026',
    })
  })

  it('can resend the verification email after registering', async () => {
    const sent = mockRegister(created)
    renderApp('/register')
    const user = userEvent.setup({ delay: null })

    await fillForm(user)
    await submit(user)
    await user.click(await screen.findByRole('button', { name: 'Resend verification email' }))

    expect(await screen.findByText(/a new verification link is on its way/)).toBeInTheDocument()
    expect(sent.find((entry) => entry.path === '/api/auth/resend-verification/')?.request.body).toEqual({ email: 'sita@example.com' })
  })

  it('sends the chosen preferred language', async () => {
    const sent = mockRegister(created)
    renderApp('/register')
    const user = userEvent.setup({ delay: null })

    const languages = screen.getByRole('group', { name: 'Preferred language' })
    expect(within(languages).getByRole('radio', { name: 'English' })).toBeChecked()
    await user.click(within(languages).getByRole('radio', { name: 'नेपाली' }))
    await fillForm(user)
    await submit(user)

    await screen.findByRole('heading', { level: 1, name: 'Check your email' })
    expect(sent.find((entry) => entry.path === '/api/auth/register/')?.request.body).toMatchObject({ preferred_language: 'ne' })
  })

  it('shows the backend errors next to their fields', async () => {
    mockRegister(() => jsonResponse(400, {
      username: ['A user with that username already exists.'],
      email: ['An account with this email already exists.'],
    }))
    renderApp('/register')
    const user = userEvent.setup({ delay: null })

    await fillForm(user)
    await submit(user)

    expect(await screen.findByText('This username is already taken.')).toBeInTheDocument()
    expect(screen.getByLabelText('Email address')).toHaveAccessibleDescription('An account with this email address already exists.')
    // Email address comes before Username on the page, so it gets the focus.
    expect(screen.getByLabelText('Email address')).toHaveFocus()
  })

  it('shows backend errors in Nepali when the interface is in Nepali', async () => {
    await i18n.changeLanguage('ne')
    mockRegister(() => jsonResponse(400, { password: ['This password is too common.'] }))
    renderApp('/register')
    const user = userEvent.setup({ delay: null })

    await user.type(screen.getByLabelText('पूरा नाम'), 'सीता श्रेष्ठ')
    await user.type(screen.getByLabelText('प्रयोगकर्ता नाम'), 'sita')
    await user.type(screen.getByLabelText('इमेल ठेगाना'), 'sita@example.com')
    await user.type(screen.getByLabelText('पासवर्ड'), 'password123')
    await user.type(screen.getByLabelText('पासवर्ड पुष्टि गर्नुहोस्'), 'password123')
    await user.click(screen.getByRole('button', { name: 'खाता बनाउनुहोस्' }))

    expect(await screen.findByText('यो पासवर्ड धेरै सामान्य छ। अनुमान गर्न गाह्रो पासवर्ड छान्नुहोस्।')).toBeInTheDocument()
    expect(within(screen.getByRole('group', { name: 'मनपर्ने भाषा' })).getByRole('radio', { name: 'नेपाली' })).toBeChecked()
  })

  it('explains a server failure', async () => {
    mockRegister(() => jsonResponse(500, { detail: 'Server error.' }))
    renderApp('/register')
    const user = userEvent.setup({ delay: null })

    await fillForm(user)
    await submit(user)

    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong on our side.')
  })

  it('links back to the login page', () => {
    mockRegister(created)
    renderApp('/register')

    expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login')
  })
})
