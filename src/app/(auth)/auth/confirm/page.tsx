import type { Metadata } from 'next'
import Link from 'next/link'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { ArrowLeft, MailCheck, RefreshCw, ShieldCheck } from 'lucide-react'
import { Alert } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  EMAIL_LINK_COPY,
  EMAIL_LINK_CSRF_COOKIE,
  EMAIL_LINK_CSRF_FIELD,
  isEmailOtpType,
} from '@/lib/auth/email-link'

export const metadata: Metadata = {
  title: 'Confirm email link',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
}

type Params = Record<string, string | string[] | undefined>
const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

export default async function ConfirmEmailLinkPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams
  const status = first(params.status)

  if (status === 'email_change_pending') {
    return (
      <div className="space-y-6">
        <div className="text-center space-y-2">
          <div className="mx-auto w-16 h-16 bg-accent-muted rounded-full flex items-center justify-center mb-4">
            <MailCheck className="h-8 w-8 text-accent" />
          </div>
          <h1 className="text-display text-3xl text-text-primary">One more step</h1>
          <p className="text-text-secondary">
            This email address is confirmed, but your email change is not finished yet.
          </p>
        </div>
        <div className="card p-6 space-y-4">
          <Alert variant="success">
            Open the confirmation link sent to your other email address (your current or new inbox) to finish the change.
          </Alert>
          <Button variant="outline" className="w-full" asChild>
            <Link href="/login">
              <ArrowLeft className="h-4 w-4" />
              Back to Sign In
            </Link>
          </Button>
        </div>
      </div>
    )
  }

  const tokenHash = first(params.token_hash)
  const type = first(params.type)
  const next = first(params.next)

  if (!tokenHash) redirect('/auth-code-error?reason=missing_code')
  if (!isEmailOtpType(type)) redirect('/auth-code-error?reason=callback_failed')

  const copy = EMAIL_LINK_COPY[type]
  const csrfToken = (await cookies()).get(EMAIL_LINK_CSRF_COOKIE)?.value
  const reloadParams = new URLSearchParams({ token_hash: tokenHash, type })
  if (next) reloadParams.set('next', next)

  return (
    <div className="space-y-6">
      <div className="text-center space-y-2">
        <div className="mx-auto w-16 h-16 bg-accent-muted rounded-full flex items-center justify-center mb-4">
          <MailCheck className="h-8 w-8 text-accent" />
        </div>
        <h1 className="text-display text-3xl text-text-primary">{copy.title}</h1>
        <p className="text-text-secondary">{copy.description}</p>
      </div>

      <div className="card p-6 space-y-4">
        {csrfToken ? (
          <form method="post" action="/auth/callback" className="space-y-4">
            <input type="hidden" name={EMAIL_LINK_CSRF_FIELD} value={csrfToken} />
            <input type="hidden" name="token_hash" value={tokenHash} />
            <input type="hidden" name="type" value={type} />
            {next ? <input type="hidden" name="next" value={next} /> : null}
            <Button type="submit" className="w-full">
              <ShieldCheck className="h-4 w-4" />
              {copy.action}
            </Button>
          </form>
        ) : (
          <>
            <Alert variant="warning">
              This confirmation page has expired. Reload it to continue with the same email link.
            </Alert>
            <Button variant="default" className="w-full" asChild>
              <a href={`/auth/callback?${reloadParams.toString()}`}>
                <RefreshCw className="h-4 w-4" />
                Reload confirmation
              </a>
            </Button>
          </>
        )}
        <div className="pt-4 border-t border-border">
          <Button variant="outline" className="w-full" asChild>
            <Link href="/login">
              <ArrowLeft className="h-4 w-4" />
              Back to Sign In
            </Link>
          </Button>
        </div>
      </div>
    </div>
  )
}
