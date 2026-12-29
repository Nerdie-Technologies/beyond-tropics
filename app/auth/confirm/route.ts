import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

/**
 * Where the link in the confirmation email lands. Supabase has already
 * confirmed the address when it sends a `code`; exchanging it also signs the
 * person in, which only works in the browser they signed up with.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl
  const code = searchParams.get('code')
  const tokenHash = searchParams.get('token_hash')

  function finish(result?: 'expired' | 'log-in') {
    const url = new URL('/auth/confirmed', request.nextUrl.origin)
    if (result) url.searchParams.set('result', result)
    return NextResponse.redirect(url)
  }

  const supabase = await createClient()
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    return finish(error ? 'log-in' : undefined)
  }
  if (tokenHash) {
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' })
    return finish(error ? 'expired' : undefined)
  }
  return finish('expired')
}
