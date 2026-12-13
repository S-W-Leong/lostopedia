// @vitest-environment node
import { NextRequest } from 'next/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }))

const CANONICAL = 'https://community.example.org'
const CSRF = 'a'.repeat(64)

function mockVerifyOtp(result: unknown = { data: { session: { access_token: 'token' }, user: {} }, error: null }) {
  const verifyOtp = vi.fn().mockResolvedValue(result)
  mocks.createClient.mockResolvedValue({ auth: { verifyOtp } })
  return verifyOtp
}

function postRequest({
  url = `${CANONICAL}/auth/callback`,
  fields = {},
  csrfCookie = CSRF,
  headers = { origin: CANONICAL, 'sec-fetch-site': 'same-origin' },
}: {
  url?: string
  fields?: Record<string, string>
  csrfCookie?: string | null
  headers?: Record<string, string>
} = {}) {
  const requestHeaders = new Headers(headers)
  if (csrfCookie !== null) {
    requestHeaders.set('cookie', `email_link_csrf=${csrfCookie}`)
  }
  return new NextRequest(url, {
    method: 'POST',
    headers: requestHeaders,
    body: new URLSearchParams(fields),
  })
}

const validFields = (overrides: Record<string, string> = {}) => ({
  csrf_token: CSRF,
  token_hash: 'hash123',
  type: 'email',
  ...overrides,
})

describe('auth callback GET', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NEXT_PUBLIC_APP_URL', CANONICAL)
  })

  it('redirects alternate hostnames to canonical before handling code or token_hash', async () => {
    const { GET } = await import('../route')
    const codeRes = await GET(new NextRequest('https://alias.example.org/auth/callback?code=abc'))
    expect(codeRes.headers.get('location')).toBe(`${CANONICAL}/auth/callback?code=abc`)

    const hashRes = await GET(
      new NextRequest('https://alias.example.org/auth/callback?token_hash=hash123&type=recovery&next=/update-password')
    )
    expect(hashRes.headers.get('location')).toBe(
      `${CANONICAL}/auth/callback?token_hash=hash123&type=recovery&next=/update-password`
    )
    expect(hashRes.headers.get('set-cookie')).toBeNull()
    expect(mocks.createClient).not.toHaveBeenCalled()
  })

  it('exchanges PKCE code and sanitizes next', async () => {
    const exchangeCodeForSession = vi.fn().mockResolvedValue({ error: null })
    mocks.createClient.mockResolvedValue({ auth: { exchangeCodeForSession } })
    const { GET } = await import('../route')
    const res = await GET(new NextRequest(`${CANONICAL}/auth/callback?code=abc&next=https://evil.test`))

    expect(exchangeCodeForSession).toHaveBeenCalledWith('abc')
    expect(res.headers.get('location')).toBe(`${CANONICAL}/dashboard`)
  })

  it('never redeems token_hash on GET; sets CSRF cookie and redirects to /auth/confirm', async () => {
    const verifyOtp = mockVerifyOtp()
    const { GET } = await import('../route')
    const res = await GET(
      new NextRequest(`${CANONICAL}/auth/callback?token_hash=hash123&type=recovery&next=/update-password`)
    )

    expect(mocks.createClient).not.toHaveBeenCalled()
    expect(verifyOtp).not.toHaveBeenCalled()
    expect(res.headers.get('location')).toBe(
      `${CANONICAL}/auth/confirm?token_hash=hash123&type=recovery&next=%2Fupdate-password`
    )
    expect(res.headers.get('cache-control')).toBe('no-store')

    const setCookie = res.headers.get('set-cookie') ?? ''
    expect(setCookie).toMatch(/^email_link_csrf=[0-9a-f]{64};/)
    expect(setCookie).toMatch(/Path=\/auth/i)
    expect(setCookie).toMatch(/HttpOnly/i)
    expect(setCookie).toMatch(/SameSite=lax/i)
    expect(setCookie).toMatch(/Secure/i)
  })

  it('rejects invalid OTP types, missing params, and unconfigured production origin', async () => {
    const { GET } = await import('../route')

    const badType = await GET(new NextRequest(`${CANONICAL}/auth/callback?token_hash=hash123&type=bad`))
    expect(badType.headers.get('location')).toBe(`${CANONICAL}/auth-code-error?reason=callback_failed`)

    const missing = await GET(new NextRequest(`${CANONICAL}/auth/callback`))
    expect(missing.headers.get('location')).toBe(`${CANONICAL}/auth-code-error?reason=missing_code`)

    vi.stubEnv('NEXT_PUBLIC_APP_URL', '')
    const unconfigured = await GET(new NextRequest('https://alias.example.org/auth/callback?code=abc'))
    expect(unconfigured.status).toBe(500)
    expect(mocks.createClient).not.toHaveBeenCalled()
  })
})

describe('auth callback POST', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NEXT_PUBLIC_APP_URL', CANONICAL)
  })

  it('verifies token_hash, defaults recovery/invite to /update-password, and sanitizes next', async () => {
    const verifyOtp = mockVerifyOtp()
    const { POST } = await import('../route')

    const signup = await POST(postRequest({ fields: validFields() }))
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: 'hash123', type: 'email' })
    expect(signup.status).toBe(303)
    expect(signup.headers.get('location')).toBe(`${CANONICAL}/dashboard`)
    expect(signup.headers.get('set-cookie')).toMatch(/email_link_csrf=;.*Max-Age=0/i)

    const recovery = await POST(postRequest({ fields: validFields({ type: 'recovery' }) }))
    expect(recovery.headers.get('location')).toBe(`${CANONICAL}/update-password`)

    const invite = await POST(postRequest({ fields: validFields({ type: 'invite' }) }))
    expect(invite.headers.get('location')).toBe(`${CANONICAL}/update-password`)

    const openRedirect = await POST(postRequest({ fields: validFields({ next: 'https://evil.test' }) }))
    expect(openRedirect.headers.get('location')).toBe(`${CANONICAL}/dashboard`)
  })

  it.each([
    ['missing CSRF cookie', { csrfCookie: null, fields: validFields() }],
    ['mismatched CSRF token', { fields: validFields({ csrf_token: 'b'.repeat(64) }) }],
    ['cross-origin Origin', { fields: validFields(), headers: { origin: 'https://evil.test' } }],
    ['cross-site Sec-Fetch-Site', { fields: validFields(), headers: { origin: CANONICAL, 'sec-fetch-site': 'cross-site' } }],
    ['missing Origin and Referer', { fields: validFields(), headers: {} }],
    ['alternate production host', { url: 'https://alias.example.org/auth/callback', fields: validFields(), headers: { origin: 'https://alias.example.org' } }],
  ])('rejects %s without calling verifyOtp', async (_label, options) => {
    const verifyOtp = mockVerifyOtp()
    const { POST } = await import('../route')
    const res = await POST(postRequest(options))

    expect(verifyOtp).not.toHaveBeenCalled()
    expect(res.status).toBe(303)
    expect(res.headers.get('location')).toBe(`${CANONICAL}/auth-code-error?reason=invalid_request`)
  })

  it('accepts same-origin Referer fallback and maps verifyOtp errors', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})
    const verifyOtp = mockVerifyOtp()
    const { POST } = await import('../route')

    const ok = await POST(postRequest({ fields: validFields(), headers: { referer: `${CANONICAL}/auth/confirm` } }))
    expect(verifyOtp).toHaveBeenCalled()
    expect(ok.headers.get('location')).toBe(`${CANONICAL}/dashboard`)

    mockVerifyOtp({ data: { session: null, user: null }, error: { message: 'Expired', code: 'otp_expired' } })
    const expired = await POST(postRequest({ fields: validFields({ type: 'recovery' }) }))
    expect(expired.headers.get('location')).toBe(`${CANONICAL}/auth-code-error?reason=expired_link`)

    consoleError.mockRestore()
  })

  it('redirects first secure email-change confirmation (no session) to pending confirmation state', async () => {
    mockVerifyOtp({ data: { session: null, user: null }, error: null })
    const { POST } = await import('../route')
    const pending = await POST(postRequest({ fields: validFields({ type: 'email_change', next: '/profile' }) }))
    expect(pending.status).toBe(303)
    expect(pending.headers.get('location')).toBe(`${CANONICAL}/auth/confirm?status=email_change_pending`)

    mockVerifyOtp()
    const complete = await POST(postRequest({ fields: validFields({ type: 'email_change', next: '/profile' }) }))
    expect(complete.headers.get('location')).toBe(`${CANONICAL}/profile`)
  })
})
