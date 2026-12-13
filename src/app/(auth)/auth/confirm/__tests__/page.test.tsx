import { render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  cookieValue: undefined as string | undefined,
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`)
  }),
}))

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) =>
      name === 'email_link_csrf' && mocks.cookieValue ? { name, value: mocks.cookieValue } : undefined,
  }),
}))
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }))

const CSRF = 'c'.repeat(64)

async function renderPage(params: Record<string, string>) {
  const { default: ConfirmEmailLinkPage } = await import('../page')
  const ui = await ConfirmEmailLinkPage({ searchParams: Promise.resolve(params) })
  return render(ui)
}

function hiddenValue(container: HTMLElement, name: string) {
  return container.querySelector<HTMLInputElement>(`input[type="hidden"][name="${name}"]`)?.value
}

describe('ConfirmEmailLinkPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://community.example.org')
    mocks.cookieValue = CSRF
  })

  it('renders a same-origin POST form with the CSRF token and link parameters', async () => {
    const { container } = await renderPage({ token_hash: 'hash123', type: 'recovery', next: '/update-password' })

    const form = container.querySelector('form')
    expect(form).toHaveAttribute('method', 'post')
    expect(form).toHaveAttribute('action', '/auth/callback')
    expect(hiddenValue(container, 'csrf_token')).toBe(CSRF)
    expect(hiddenValue(container, 'token_hash')).toBe('hash123')
    expect(hiddenValue(container, 'type')).toBe('recovery')
    expect(hiddenValue(container, 'next')).toBe('/update-password')
    expect(screen.getByRole('heading', { name: 'Reset your password' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Continue to reset password/ })).toBeInTheDocument()
  })

  it.each([
    ['signup', 'Confirm your email', /Confirm email address/],
    ['email', 'Confirm your email', /Confirm email address/],
    ['invite', 'Accept your invitation', /Accept invitation/],
    ['email_change', 'Confirm email change', /Confirm email change/],
    ['magiclink', 'Sign in with magic link', /^Sign in$/],
  ])('explains the %s action', async (type, heading, button) => {
    const { container } = await renderPage({ token_hash: 'hash123', type })

    expect(screen.getByRole('heading', { name: heading })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: button })).toBeInTheDocument()
    expect(hiddenValue(container, 'next')).toBeUndefined()
  })

  it('offers a reload through /auth/callback when the CSRF cookie is missing', async () => {
    mocks.cookieValue = undefined
    const { container } = await renderPage({ token_hash: 'hash123', type: 'email' })

    expect(container.querySelector('form')).toBeNull()
    expect(screen.getByRole('link', { name: /Reload confirmation/ })).toHaveAttribute(
      'href',
      '/auth/callback?token_hash=hash123&type=email'
    )
  })

  it('renders the public pending state after the first secure email-change confirmation', async () => {
    mocks.cookieValue = undefined
    await renderPage({ status: 'email_change_pending' })

    expect(screen.getByRole('heading', { name: 'One more step' })).toBeInTheDocument()
    expect(screen.getByText(/other email address/i)).toBeInTheDocument()
  })

  it('redirects missing token hashes and invalid types to the error page', async () => {
    await expect(renderPage({ type: 'email' })).rejects.toThrow('NEXT_REDIRECT:/auth-code-error?reason=missing_code')
    await expect(renderPage({ token_hash: 'hash123', type: 'sms' })).rejects.toThrow(
      'NEXT_REDIRECT:/auth-code-error?reason=callback_failed'
    )
    await expect(renderPage({ token_hash: 'hash123' })).rejects.toThrow(
      'NEXT_REDIRECT:/auth-code-error?reason=callback_failed'
    )
  })
})
