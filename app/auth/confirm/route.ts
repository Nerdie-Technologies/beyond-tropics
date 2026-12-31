import type { EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { EMAIL_CHANGE_COOKIE } from '@/lib/account'
import { createClient } from '@/lib/supabase/server'

const OTP_TYPES: EmailOtpType[] = ['email', 'signup', 'email_change']

/**
 * Where the link in a confirmation email lands. Supabase has already
 * confirmed the address when it sends a `code`; exchanging it also signs the
 * person in, which only works in the browser they asked from.
 *
 * Links for a change of email address carry `flow=email-change` (or arrive
 * while the email-change cookie is set) and lead back to Settings.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')
  const requestedType = searchParams.get('type') as EmailOtpType | null
  const emailChange = searchParams.get('flow') === 'email-change' || requestedType === 'email_change' || request.cookies.has(EMAIL_CHANGE_COOKIE)

  function finish(result?: 'expired' | 'log-in') {
    const url = new URL('/auth/confirmed', request.nextUrl.origin)
    if (result) url.searchParams.set('result', result)
    return NextResponse.redirect(url)
  }

  function finishEmailChange(result: 'changed' | 'other-link' | 'expired' | 'other-browser') {
    const url = new URL('/settings', request.nextUrl.origin)
    url.searchParams.set('email', result)
    url.hash = 'contact'
    const response = NextResponse.redirect(url)
    if (result === 'changed') response.cookies.delete(EMAIL_CHANGE_COOKIE)
    return response
  }

  const supabase = await createClient()

  if (emailChange) {
    if (searchParams.has('error_code') || searchParams.has('error')) return finishEmailChange('expired')
    if (code) {
      const { error } = await supabase.auth.exchangeCodeForSession(code)
      return finishEmailChange(error ? 'other-browser' : 'changed')
    }
    if (tokenHash) {
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email_change' })
      return finishEmailChange(error ? 'expired' : 'changed')
    }
    // With secure email change on, the first of the two links only says
    // "Confirmation link accepted"; the other address still has to confirm.
    return finishEmailChange(searchParams.has('message') ? 'other-link' : 'expired')
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    return finish(error ? 'log-in' : undefined)
  }
  if (tokenHash) {
    const type = requestedType && OTP_TYPES.includes(requestedType) ? requestedType : 'email'
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    return finish(error ? 'expired' : undefined)
  }
  return finish('expired')
}
