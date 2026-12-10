import { createClient } from '@/lib/supabase/server'
import type { EmailOtpType } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'
import { safePostAuthRedirectPath } from '@/lib/auth/post-auth-redirect'
import { resolveAppUrl } from '@/lib/organization/app-url'

const VALID_EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
])

function isEmailOtpType(value: string | null): value is EmailOtpType {
  return value !== null && VALID_EMAIL_OTP_TYPES.has(value as EmailOtpType)
}

function resolveCallbackNextPath(
  nextParam: string | null,
  otpType?: EmailOtpType
): string {
  if (nextParam) {
    return safePostAuthRedirectPath(nextParam)
  }
  if (otpType === 'recovery' || otpType === 'invite') {
    return '/update-password'
  }
  return safePostAuthRedirectPath(null)
}

/**
 * Auth callback handler for email verification, password reset, invitations, and PKCE callbacks.
 * Supports cross-browser token_hash verification via verifyOtp as well as PKCE code exchange.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  let canonicalOrigin: string
  try {
    canonicalOrigin = resolveAppUrl(process.env.NEXT_PUBLIC_APP_URL, process.env.NODE_ENV)
  } catch {
    return NextResponse.json({ error: 'Application origin is not configured' }, { status: 500 })
  }
  if (process.env.NODE_ENV === 'production' && origin !== canonicalOrigin) {
    const canonicalUrl = new URL(request.url)
    canonicalUrl.protocol = new URL(canonicalOrigin).protocol
    canonicalUrl.host = new URL(canonicalOrigin).host
    return NextResponse.redirect(canonicalUrl)
  }

  const tokenHash = searchParams.get('token_hash')
  const rawType = searchParams.get('type')
  const code = searchParams.get('code')
  const nextParam = searchParams.get('next')

  if (tokenHash) {
    if (!isEmailOtpType(rawType)) {
      return NextResponse.redirect(`${canonicalOrigin}/auth-code-error?reason=callback_failed`)
    }

    const next = resolveCallbackNextPath(nextParam, rawType)
    const supabase = await createClient()
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: rawType,
    })

    if (!error) {
      return NextResponse.redirect(`${canonicalOrigin}${next}`)
    }

    console.error('Auth OTP verification error:', error.message, error.code)
    const reason = error.code === 'otp_expired' ? 'expired_link' : 'callback_failed'
    return NextResponse.redirect(`${canonicalOrigin}/auth-code-error?reason=${reason}`)
  }

  if (code) {
    const next = resolveCallbackNextPath(nextParam)
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      return NextResponse.redirect(`${canonicalOrigin}${next}`)
    } else {
      // Log the error for debugging
      console.error('Email verification error:', error.message, error.code)
      const reason = error.code === 'otp_expired'
        ? 'expired_link'
        : error.code === 'flow_state_not_found'
          ? 'missing_pkce_state'
          : 'callback_failed'
      return NextResponse.redirect(`${canonicalOrigin}/auth-code-error?reason=${reason}`)
    }
  }

  // If there's an error or no code/token_hash, redirect to an error page
  return NextResponse.redirect(`${canonicalOrigin}/auth-code-error?reason=missing_code`)
}
