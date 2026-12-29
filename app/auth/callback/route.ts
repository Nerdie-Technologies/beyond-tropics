import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

// Handles the redirect back from Supabase after email confirmation or
// OAuth (Google/Apple) sign-in, exchanges the code for a session, then
// sends the user into onboarding.
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')
  const requested = searchParams.get('next')
  // Only paths on this site, so a crafted link cannot send people elsewhere.
  const next = requested?.startsWith('/') && !requested.startsWith('//') ? requested : '/onboarding'

  if (code) {
    const supabase = await createClient()
    const { error } = await supabase.auth.exchangeCodeForSession(code)

    if (!error) {
      return NextResponse.redirect(`${origin}${next}`)
    }
  }

  return NextResponse.redirect(`${origin}/auth/login?error=auth_callback_failed`)
}
