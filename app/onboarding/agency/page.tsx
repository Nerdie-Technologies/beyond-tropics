import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AgencyProfileForm } from './agency-profile-form'

export const instant = false

export default async function AgencyOnboardingPage() {
  await connection()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name, avatar_url')
    .eq('id', user.id)
    .maybeSingle()
  if (profile?.role !== 'agency') redirect('/onboarding')

  const { data: agency } = await supabase
    .from('agencies')
    .select('agency_name, registration_number, company_bio')
    .eq('id', user.id)
    .maybeSingle()
  if (agency) redirect('/dashboard/agency')

  return (
    <main className="min-h-screen bg-[#F4F2EC] px-4 py-10 text-[#202B25] sm:py-16">
      <div className="mx-auto max-w-2xl">
        <p className="text-xs font-semibold uppercase text-[#A25D49]">Agency setup</p>
        <h1 className="mt-2 text-3xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>Create your agency profile</h1>
        <p className="mt-2 text-sm leading-6 text-[#606B62]">Set up your public company page. You can update these details later.</p>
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
