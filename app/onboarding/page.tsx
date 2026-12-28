import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { RoleSelector } from './role-selector'

export const instant = false

export default async function OnboardingPage() {
  await connection()
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/auth/login')
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  // No role chosen yet — show the role selector.
  if (!profile?.role) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/30 px-4 py-12">
        <RoleSelector />
      </div>
    )
  }

  // Role chosen — check whether the role-specific details are complete.
  if (profile.role === 'tour_guide') {
    const { data: tg } = await supabase
      .from('tour_guides')
      .select('id')
      .eq('id', user.id)
      .maybeSingle()

    if (!tg) redirect('/onboarding/tour-guide')
    redirect('/dashboard/tour-guide')
  }

  if (profile.role === 'explorer') {
    const { data: explorer } = await supabase
      .from('explorers')
      .select('id')
      .eq('id', user.id)
      .maybeSingle()

    if (!explorer) redirect('/onboarding/explorer')
    redirect('/dashboard/explorer')
  }

  if (profile.role === 'agency') {
    const { data: agency } = await supabase
      .from('agencies')
      .select('id')
      .eq('id', user.id)
      .maybeSingle()

    if (!agency) redirect('/onboarding/agency')
    redirect('/dashboard/agency')
  }

  // Admins skip onboarding entirely.
  redirect('/admin')
}
