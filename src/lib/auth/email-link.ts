import type { EmailOtpType } from '@supabase/supabase-js'

export const EMAIL_LINK_CONFIRM_PATH = '/auth/confirm'
export const EMAIL_LINK_CSRF_COOKIE = 'email_link_csrf'
export const EMAIL_LINK_CSRF_FIELD = 'csrf_token'

const VALID_EMAIL_OTP_TYPES = new Set<EmailOtpType>([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
])

export function isEmailOtpType(value: string | null | undefined): value is EmailOtpType {
  return typeof value === 'string' && VALID_EMAIL_OTP_TYPES.has(value as EmailOtpType)
}

export const EMAIL_LINK_COPY: Record<
  EmailOtpType,
  { title: string; description: string; action: string }
> = {
  recovery: {
    title: 'Reset your password',
    description: 'Continue to verify this password reset request and choose a new password.',
    action: 'Continue to reset password',
  },
  invite: {
    title: 'Accept your invitation',
    description: 'Accept your invitation and set a password for your new account.',
    action: 'Accept invitation',
  },
  email_change: {
    title: 'Confirm email change',
    description: 'Confirm that you want to change the email address on your account.',
    action: 'Confirm email change',
  },
  magiclink: {
    title: 'Sign in with magic link',
    description: 'Continue to sign in to your account with this one-time link.',
    action: 'Sign in',
  },
  signup: {
    title: 'Confirm your email',
    description: 'Confirm your email address to finish creating your account.',
    action: 'Confirm email address',
  },
  email: {
    title: 'Confirm your email',
    description: 'Confirm your email address to finish creating your account.',
    action: 'Confirm email address',
  },
}
