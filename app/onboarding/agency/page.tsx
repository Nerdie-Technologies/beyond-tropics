import { SetupShell } from '@/components/setup-shell'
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
    <SetupShell title="Create your agency profile" detail="Set up your public company page. You can update these details later.">
        <AgencyProfileForm initial={{
          agencyName: profile.full_name ?? '',
          registrationNumber: '',
          companyBio: '',
          avatarUrl: profile.avatar_url,
          avatarPath: profile.avatar_path,
        }} />
    </SetupShell>
  )
}
