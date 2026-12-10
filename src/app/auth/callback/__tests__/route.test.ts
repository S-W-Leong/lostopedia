import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({ createClient: vi.fn() }))
vi.mock('@/lib/supabase/server', () => ({ createClient: mocks.createClient }))

describe('auth callback', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://community.example.org')
  })

  it('redirects an alternate hostname to canonical before exchanging the code', async () => {
    const { GET } = await import('../route')
    const response = await GET(new Request('https://alias.example.org/auth/callback?code=abc'))

    expect(response.headers.get('location')).toBe('https://community.example.org/auth/callback?code=abc')
    expect(mocks.createClient).not.toHaveBeenCalled()
  })

  it('validates next and redirects successful callbacks on the canonical origin', async () => {
    mocks.createClient.mockResolvedValue({
      auth: { exchangeCodeForSession: vi.fn().mockResolvedValue({ error: null }) },
    })
    const { GET } = await import('../route')
    const response = await GET(new Request('https://community.example.org/auth/callback?code=abc&next=https://evil.test'))

    expect(response.headers.get('location')).toBe('https://community.example.org/dashboard')
  })

  it('redirects an alternate hostname to canonical before verifying token_hash', async () => {
    const { GET } = await import('../route')
    const response = await GET(
      new Request('https://alias.example.org/auth/callback?token_hash=hash123&type=recovery&next=/update-password')
    )

    expect(response.headers.get('location')).toBe(
      'https://community.example.org/auth/callback?token_hash=hash123&type=recovery&next=/update-password'
    )
    expect(mocks.createClient).not.toHaveBeenCalled()
  })

  it('verifies signup email token_hash via verifyOtp and redirects to dashboard', async () => {
    const verifyOtp = vi.fn().mockResolvedValue({ error: null })
    mocks.createClient.mockResolvedValue({
      auth: { verifyOtp },
    })
    const { GET } = await import('../route')
    const response = await GET(
      new Request('https://community.example.org/auth/callback?token_hash=hash123&type=email')
    )

    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: 'hash123', type: 'email' })
    expect(response.headers.get('location')).toBe('https://community.example.org/dashboard')
  })

  it('defaults recovery and invite token_hash callbacks to /update-password when next is omitted', async () => {
    const verifyOtp = vi.fn().mockResolvedValue({ error: null })
    mocks.createClient.mockResolvedValue({
      auth: { verifyOtp },
    })
    const { GET } = await import('../route')

    const recoveryResponse = await GET(
      new Request('https://community.example.org/auth/callback?token_hash=rec123&type=recovery')
    )
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: 'rec123', type: 'recovery' })
    expect(recoveryResponse.headers.get('location')).toBe('https://community.example.org/update-password')

    const inviteResponse = await GET(
      new Request('https://community.example.org/auth/callback?token_hash=inv123&type=invite')
    )
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: 'inv123', type: 'invite' })
    expect(inviteResponse.headers.get('location')).toBe('https://community.example.org/update-password')
  })

  it('sanitizes next on token_hash callbacks and rejects invalid OTP types', async () => {
    const verifyOtp = vi.fn().mockResolvedValue({ error: null })
    mocks.createClient.mockResolvedValue({
      auth: { verifyOtp },
    })
    const { GET } = await import('../route')

    const safeNextResponse = await GET(
      new Request('https://community.example.org/auth/callback?token_hash=hash123&type=email_change&next=https://evil.test')
    )
    expect(verifyOtp).toHaveBeenCalledWith({ token_hash: 'hash123', type: 'email_change' })
    expect(safeNextResponse.headers.get('location')).toBe('https://community.example.org/dashboard')

    vi.clearAllMocks()
    const invalidTypeResponse = await GET(
      new Request('https://community.example.org/auth/callback?token_hash=hash123&type=invalid_type')
    )
    expect(mocks.createClient).not.toHaveBeenCalled()
    expect(invalidTypeResponse.headers.get('location')).toBe(
      'https://community.example.org/auth-code-error?reason=callback_failed'
    )
  })

  it('maps expired token_hash errors to expired_link', async () => {
    const verifyOtp = vi.fn().mockResolvedValue({
      error: { message: 'Token has expired', code: 'otp_expired' },
    })
    mocks.createClient.mockResolvedValue({
      auth: { verifyOtp },
    })
    const { GET } = await import('../route')
    const response = await GET(
      new Request('https://community.example.org/auth/callback?token_hash=expired123&type=recovery')
    )

    expect(response.headers.get('location')).toBe(
      'https://community.example.org/auth-code-error?reason=expired_link'
    )
  })

  it('rejects a production callback when the canonical origin is not configured', async () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', '')
    const { GET } = await import('../route')
    const response = await GET(new Request('https://alias.example.org/auth/callback?code=abc'))
    expect(response.status).toBe(500)
    expect(mocks.createClient).not.toHaveBeenCalled()
  })
})
