import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { AgencyProfileForm } from './agency-profile-form'

export const instant = false

export default async function AgencyOnboardingPage() {
  await connection()
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])
  if (!user) redirect('/auth/login')

  const profile = await getViewerProfile()
  if (profile?.role !== 'agency') redirect('/onboarding')

  const { data: agency } = await supabase
    .from('agencies')
    .select('agency_name, registration_number, company_bio')
    .eq('id', user.id)
    .maybeSingle()
  if (agency) redirect('/dashboard/agency')

  return (
    <main className="min-h-screen bg-canvas px-4 py-10 text-body sm:py-16">
      <div className="mx-auto max-w-2xl">
        <p className="text-xs font-semibold uppercase text-clay">Agency setup</p>
        <h1 className="mt-2 text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Create your agency profile</h1>
        <p className="mt-2 text-sm leading-6 text-soft">Set up your public company page. You can update these details later.</p>
        <AgencyProfileForm initial={{
          agencyName: profile.full_name ?? '',
          registrationNumber: '',
          companyBio: '',
          avatarUrl: profile.avatar_url ?? '',
        }} />
      </div>
    </main>
  )
}
