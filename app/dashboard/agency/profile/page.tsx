import { AppHeader } from '@/components/app-header'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { UserCheck, Building2 } from 'lucide-react'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { ProfilePhotoManager } from '@/components/profile-photo-manager'
import { PayoutSettings } from '@/components/payout-settings'
import { ContactDetails } from '@/components/contact-details'
import Link from 'next/link'

export default async function AgencyProfilePage() {
  await connection()
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])

  if (!user) redirect('/auth/login?next=%2Fdashboard%2Fagency%2Fprofile')

  const [profile, { data: agency }] = await Promise.all([
    getViewerProfile(),
    supabase
      .from('agencies')
      .select('agency_name, registration_number, company_bio, application_status')
      .eq('id', user.id)
      .maybeSingle(),
  ])
  if (profile?.role !== 'agency') redirect('/onboarding')

  if (!agency) redirect('/onboarding/agency')

  const activeBadges = agency.application_status === 'approved' ? 'bg-good text-leaf' : agency.application_status === 'rejected' ? 'bg-bad text-danger' : 'bg-warn text-amber'

  return (
    <div className="min-h-screen text-body">
      <AppHeader />

      <main className="page-shell py-8 lg:py-10">
        <section className="flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-center">
          <ProfilePhotoManager name={agency.agency_name} avatarUrl={profile.avatar_url} avatarPath={profile.avatar_path} />
          <div className="min-w-0 flex-1">
            <p className="type-eyebrow text-clay">Agency profile</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="type-h1 text-ink">{agency.agency_name}</h1>
              <span className={`rounded-full px-2 py-1 text-xs font-medium capitalize ${activeBadges}`}>Application {agency.application_status}</span>
              {agency.application_status === 'approved' && <span className="inline-flex items-center gap-1 rounded-full bg-good text-leaf px-2 py-1 text-xs font-medium"><UserCheck className="h-4 w-4" />Approved agency</span>}
            </div>
            <p className="mt-2 text-sm text-soft">{agency.registration_number ? `Registration ${agency.registration_number}` : 'Business registration not added'}</p>
            <div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-clay" /><span className="text-sm text-quiet">Travel agency</span></div>
          </div>
        </section>

        <div className="mt-8 grid items-start gap-6 xl:grid-cols-2">
        {agency.company_bio && (
          <section className="glass-panel p-6">
            <p className="type-eyebrow text-clay">About the agency</p>
            <p className="mt-2 text-sm leading-6 text-soft">{agency.company_bio}</p>
          </section>
        )}

        <ContactDetails />

        <PayoutSettings />
        </div>

        <div className="mt-8 flex flex-wrap justify-end gap-4">
          {agency.application_status === 'approved' && <Link href={`/agencies/${user.id}`} className="inline-flex h-10 items-center gap-2 border border-line px-4 text-sm font-medium text-ink hover:bg-ink/10 rounded-full press">View public page</Link>}
          <Link href="/dashboard/agency" className="inline-flex h-10 items-center gap-2 bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover rounded-full press">
            Go to dashboard
          </Link>
        </div>
      </main>
    </div>
  )
}
