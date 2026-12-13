import { randomBytes, timingSafeEqual } from 'node:crypto'
import type { EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { safePostAuthRedirectPath } from '@/lib/auth/post-auth-redirect'
import {
  EMAIL_LINK_CONFIRM_PATH,
  EMAIL_LINK_CSRF_COOKIE,
  EMAIL_LINK_CSRF_FIELD,
  isEmailOtpType,
} from '@/lib/auth/email-link'
import { resolveAppUrl } from '@/lib/organization/app-url'

const CSRF_PATTERN = /^[0-9a-f]{64}$/
const CSRF_MAX_AGE = 60 * 60

const resolveNext = (next: string | null, type?: EmailOtpType) =>
  next ? safePostAuthRedirectPath(next) : type === 'recovery' || type === 'invite' ? '/update-password' : '/dashboard'

const csrfCookie = (maxAge: number) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/auth',
  maxAge,
})

function resolveOrigin(): string | null {
  try {
    return resolveAppUrl(process.env.NEXT_PUBLIC_APP_URL, process.env.NODE_ENV)
  } catch {
    return null
  }
}

function isSameOrigin(request: Request, expectedOrigin: string): boolean {
  const fetchSite = request.headers.get('sec-fetch-site')
  if (fetchSite && fetchSite !== 'same-origin') return false
  const origin = request.headers.get('origin')
  if (origin) return origin === expectedOrigin
  const referer = request.headers.get('referer')
  if (!referer) return false
  try {
    return new URL(referer).origin === expectedOrigin
  } catch {
    return false
  }
}

function csrfMatches(cookie: string | undefined, field: string | null): boolean {
  if (!cookie || !field || !CSRF_PATTERN.test(cookie) || cookie.length !== field.length) return false
  return timingSafeEqual(Buffer.from(cookie), Buffer.from(field))
}

function postRedirect(url: string) {
  const res = NextResponse.redirect(url, 303)
  res.headers.set('Cache-Control', 'no-store')
  res.cookies.set(EMAIL_LINK_CSRF_COOKIE, '', csrfCookie(0))
  return res
}

export async function GET(request: NextRequest) {
  const canonicalOrigin = resolveOrigin()
  if (!canonicalOrigin) return NextResponse.json({ error: 'Application origin is not configured' }, { status: 500 })

  const { searchParams, origin } = new URL(request.url)
  if (process.env.NODE_ENV === 'production' && origin !== canonicalOrigin) {
    const url = new URL(request.url)
    url.protocol = new URL(canonicalOrigin).protocol
    url.host = new URL(canonicalOrigin).host
    return NextResponse.redirect(url)
  }

  const tokenHash = searchParams.get('token_hash')
  const rawType = searchParams.get('type')
  const code = searchParams.get('code')
  const nextParam = searchParams.get('next')

  if (tokenHash) {
    if (!isEmailOtpType(rawType)) {
      return NextResponse.redirect(`${canonicalOrigin}/auth-code-error?reason=callback_failed`)
    }
    const params = new URLSearchParams({ token_hash: tokenHash, type: rawType })
    if (nextParam) params.set('next', nextParam)

    const res = NextResponse.redirect(`${canonicalOrigin}${EMAIL_LINK_CONFIRM_PATH}?${params.toString()}`)
    res.headers.set('Cache-Control', 'no-store')
    const existing = request.cookies.get(EMAIL_LINK_CSRF_COOKIE)?.value
    const token = existing && CSRF_PATTERN.test(existing) ? existing : randomBytes(32).toString('hex')
    res.cookies.set(EMAIL_LINK_CSRF_COOKIE, token, csrfCookie(CSRF_MAX_AGE))
    return res
  }

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(`${canonicalOrigin}${resolveNext(nextParam)}`)

    console.error('Email verification error:', error.message, error.code)
    const reason = error.code === 'otp_expired'
      ? 'expired_link'
      : error.code === 'flow_state_not_found'
        ? 'missing_pkce_state'
        : 'callback_failed'
    return NextResponse.redirect(`${canonicalOrigin}/auth-code-error?reason=${reason}`)
  }

  return NextResponse.redirect(`${canonicalOrigin}/auth-code-error?reason=missing_code`)
}

export async function POST(request: NextRequest) {
  const canonicalOrigin = resolveOrigin()
  if (!canonicalOrigin) return NextResponse.json({ error: 'Application origin is not configured' }, { status: 500 })

  const requestOrigin = new URL(request.url).origin
  const expectedOrigin = process.env.NODE_ENV === 'production' ? canonicalOrigin : requestOrigin
  const invalidUrl = `${canonicalOrigin}/auth-code-error?reason=invalid_request`

  if (requestOrigin !== expectedOrigin || !isSameOrigin(request, expectedOrigin)) {
    return postRedirect(invalidUrl)
  }

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return postRedirect(invalidUrl)
  }

  const field = (name: string) => {
    const v = form.get(name)
    return typeof v === 'string' ? v : null
  }

  if (!csrfMatches(request.cookies.get(EMAIL_LINK_CSRF_COOKIE)?.value, field(EMAIL_LINK_CSRF_FIELD))) {
    return postRedirect(invalidUrl)
  }

  const tokenHash = field('token_hash')
  const rawType = field('type')
  if (!tokenHash) return postRedirect(`${canonicalOrigin}/auth-code-error?reason=missing_code`)
  if (!isEmailOtpType(rawType)) return postRedirect(`${canonicalOrigin}/auth-code-error?reason=callback_failed`)

  const supabase = await createClient()
  const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: rawType })

  if (error) {
    console.error('Auth OTP verification error:', error.message, error.code)
    return postRedirect(`${canonicalOrigin}/auth-code-error?reason=${error.code === 'otp_expired' ? 'expired_link' : 'callback_failed'}`)
  }

  if (rawType === 'email_change' && !data?.session) {
    return postRedirect(`${canonicalOrigin}${EMAIL_LINK_CONFIRM_PATH}?status=email_change_pending`)
  }

  return postRedirect(`${canonicalOrigin}${resolveNext(field('next'), rawType)}`)
}
