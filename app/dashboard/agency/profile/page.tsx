import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { UserCheck, Building2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { SignOutButton } from '@/components/sign-out-button'
import { MobileMenu } from '@/components/liquid-glass/mobile-menu'
import { ProfilePhotoManager } from '@/components/profile-photo-manager'
import Link from 'next/link'

export const instant = false

export default async function AgencyProfilePage() {
  await connection()
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login?next=%2Fdashboard%2Fagency%2Fprofile')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name, avatar_url, avatar_path')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.role !== 'agency') redirect('/onboarding')

  const { data: agency } = await supabase
    .from('agencies')
    .select('agency_name, registration_number, company_bio, application_status')
    .eq('id', user.id)
    .maybeSingle()

  if (!agency) redirect('/onboarding/agency')

  const activeBadges = agency.application_status === 'approved' ? 'bg-[#DCE9DF] text-[#215A3F]' : agency.application_status === 'rejected' ? 'bg-[#F5DDDA] text-[#943F32]' : 'bg-[#F7E9C9] text-[#805E19]'

  return (
    <div className="min-h-screen bg-[#F4F2EC] text-[#202B25]">
      <header className="bg-[#163A2E] text-[#F2ECD8]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="text-lg font-semibold" style={{ fontFamily: 'var(--font-fraunces)' }}>
            Beyond Tropics
          </Link>
          <div className="hidden items-center gap-3 md:flex">
            <span className="text-sm text-[#F2ECD8]/70">Agency profile</span>
            <Link href="/dashboard/agency" className="text-sm text-[#F2ECD8] hover:text-white">Dashboard</Link>
            <Link href="/messages" className="text-sm text-[#F2ECD8] hover:text-white">Messages</Link>
            <SignOutButton className="text-[#F2ECD8] hover:text-white" />
          </div>
          <MobileMenu
            signedIn
            profile={{ role: 'agency' }}
            tone="dark"
            links={[
              { href: '/dashboard/agency', label: 'Dashboard' },
              { href: '/messages', label: 'Messages' },
            ]}
          />
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
        <section className="flex flex-col gap-5 border-b border-[#C7C4B8] pb-7 sm:flex-row sm:items-center">
          <ProfilePhotoManager name={agency.agency_name} avatarUrl={profile.avatar_url} avatarPath={profile.avatar_path} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase text-[#A25D49]">Agency profile</p>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="text-3xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>{agency.agency_name}</h1>
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${activeBadges}`}>Application {agency.application_status}</span>
              {agency.application_status === 'approved' && <span className="inline-flex items-center gap-1 rounded-full bg-[#DCE9DF] text-[#215A3F] px-2.5 py-1 text-xs font-medium"><UserCheck className="h-3.5 w-3.5" />Approved agency</span>}
            </div>
            <p className="mt-2 text-sm text-[#59645D]">{agency.registration_number ? `Registration ${agency.registration_number}` : 'Business registration not added'}</p>
            <div className="flex items-center gap-2"><Building2 className="h-4 w-4 text-[#C46B50]" /><span className="text-sm text-[#68736A]">Travel agency</span></div>
          </div>
        </section>

        {agency.company_bio && (
          <section className="mt-8 border border-[#CFCFC4] bg-white p-6">
            <p className="text-xs font-semibold uppercase text-[#A25D49]">About the agency</p>
            <p className="mt-2 text-sm leading-6 text-[#4E5B52]">{agency.company_bio}</p>
          </section>
        )}

        <section className="mt-8 grid grid-cols-2 divide-x divide-[#D5D2C7] border-b border-[#D5D2C7] py-5 sm:grid-cols-4">
          <div className="px-4 first:pl-0 last:pr-0 sm:px-5">
            <p className="text-xs text-[#737B72]">Agency name</p>
            <p className="mt-1 text-sm font-semibold text-[#193B2B]">{agency.agency_name}</p>
          </div>
          <div className="px-4 first:pl-0 last:pr-0 sm:px-5">
            <p className="text-xs text-[#737B72]">Registration</p>
            <p className="mt-1 text-sm font-semibold text-[#193B2B]">{agency.registration_number || 'Not added'}</p>
          </div>
          <div className="px-4 first:pl-0 last:pr-0 sm:px-5">
            <p className="text-xs text-[#737B72]">Application</p>
            <p className="mt-1 text-sm font-semibold text-[#193B2B]">{agency.application_status}</p>
          </div>
        </section>

        <div className="mt-8 flex justify-end gap-3">
          <Link href="/dashboard/agency" className="inline-flex h-10 items-center gap-2 bg-[#163A2E] px-4 text-sm font-medium text-white hover:bg-[#27573F]">
            Go to dashboard
          </Link>
        </div>
      </main>
    </div>
  )
}
