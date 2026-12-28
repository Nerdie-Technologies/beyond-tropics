import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { ShieldCheck, Star } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { SignOutButton } from '@/components/sign-out-button'
import { MobileMenu } from '@/components/liquid-glass/mobile-menu'
import { ProfilePhotoManager } from '@/components/profile-photo-manager'
import Link from 'next/link'

export const instant = false

export default async function TourGuideProfilePage() {
  await connection()
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login?next=%2Fdashboard%2Ftour-guide%2Fprofile')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name, avatar_url, avatar_path, phone')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.role !== 'tour_guide') redirect('/onboarding')

  const { data: guide } = await supabase
    .from('tour_guides')
    .select('tg_license_number, badge_languages, employment_type, target_markets, bio, verification_status, average_rating, total_reviews')
    .eq('id', user.id)
    .maybeSingle()

  if (!guide) redirect('/onboarding/tour-guide')

  const activeBadges = guide.verification_status === 'verified' ? 'bg-[#DCE9DF] text-[#215A3F]' : 'bg-[#F7E9C9] text-[#805E19]'

  return (
    <div className="min-h-screen bg-[#F4F2EC] text-[#202B25]">
      <header className="bg-[#163A2E] text-[#F2ECD8]">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link href="/" className="text-lg font-semibold" style={{ fontFamily: 'var(--font-fraunces)' }}>
            Beyond Tropics
          </Link>
          <div className="hidden items-center gap-3 md:flex">
            <span className="text-sm text-[#F2ECD8]/70">Guide profile</span>
            <Link href="/dashboard/tour-guide" className="text-sm text-[#F2ECD8] hover:text-white">Dashboard</Link>
            <Link href="/messages" className="text-sm text-[#F2ECD8] hover:text-white">Messages</Link>
            <SignOutButton className="text-[#F2ECD8] hover:text-white" />
          </div>
          <MobileMenu
            signedIn
            profile={{ role: 'tour_guide' }}
            tone="dark"
            links={[
              { href: '/dashboard/tour-guide', label: 'Dashboard' },
              { href: '/messages', label: 'Messages' },
            ]}
          />
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
        <section className="flex flex-col gap-5 border-b border-[#C7C4B8] pb-7 sm:flex-row sm:items-center">
          <ProfilePhotoManager name={profile.full_name ?? 'Tour guide'} avatarUrl={profile.avatar_url} avatarPath={profile.avatar_path} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase text-[#62776A]">Tour guide profile</p>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="text-3xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>{profile.full_name ?? 'Tour guide'}</h1>
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${activeBadges}`}>
                <ShieldCheck className="h-3.5 w-3.5" /> {guide.verification_status === 'verified' ? 'Verified' : 'Verification pending'}
              </span>
            </div>
            <p className="mt-2 text-sm text-[#59645D]">License {guide.tg_license_number} <span className="px-1.5 text-[#B0AA9D]">/</span> {guide.employment_type.replace('_', ' ')}</p>
            {profile.phone && <p className="mt-1 text-sm text-[#59645D]">Phone {profile.phone}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {guide.badge_languages.map((language) => <span key={language} className="border border-[#BFC9BF] px-2 py-1 text-xs text-[#34483A]">{language}</span>)}
              {guide.target_markets.map((market) => <span key={market} className="border border-[#D7B3A7] px-2 py-1 text-xs text-[#8F5140]">{market}</span>)}
            </div>
          </div>
          <div className="text-right">
            <p className="flex items-center justify-end gap-1.5 text-2xl font-semibold text-[#163A2E]">
              <Star className="h-5 w-5 fill-[#E17B54] text-[#E17B54]" /> {Number(guide.average_rating).toFixed(1)}
            </p>
            <p className="mt-1 text-sm text-[#68716A]">{guide.total_reviews} guest reviews</p>
          </div>
        </section>

        {guide.bio && (
          <section className="mt-8 border border-[#CFCFC4] bg-white p-6">
            <p className="text-xs font-semibold uppercase text-[#A25D49]">About me</p>
            <p className="mt-2 text-sm leading-6 text-[#4E5B52]">{guide.bio}</p>
          </section>
        )}

        <section className="mt-8 grid grid-cols-2 divide-x divide-[#D5D2C7] border-b border-[#D5D2C7] py-5 sm:grid-cols-4">
          <div className="px-4 first:pl-0 last:pr-0 sm:px-5">
            <p className="text-xs text-[#737B72]">License</p>
            <p className="mt-1 text-sm font-semibold text-[#193B2B]">{guide.tg_license_number}</p>
          </div>
          <div className="px-4 first:pl-0 last:pr-0 sm:px-5">
            <p className="text-xs text-[#737B72]">Employment</p>
            <p className="mt-1 text-sm font-semibold text-[#193B2B]">{guide.employment_type.replace('_', ' ')}</p>
          </div>
          <div className="px-4 first:pl-0 last:pr-0 sm:px-5">
            <p className="text-xs text-[#737B72]">Languages</p>
            <p className="mt-1 text-sm font-semibold text-[#193B2B]">{guide.badge_languages.join(', ') || '—'}</p>
          </div>
          <div className="px-4 first:pl-0 last:pr-0 sm:px-5">
            <p className="text-xs text-[#737B72]">Target markets</p>
            <p className="mt-1 text-sm font-semibold text-[#193B2B]">{guide.target_markets.join(', ') || '—'}</p>
          </div>
        </section>

        <div className="mt-8 flex justify-end gap-3">
          <Link href="/dashboard/tour-guide" className="inline-flex h-10 items-center gap-2 bg-[#163A2E] px-4 text-sm font-medium text-white hover:bg-[#27573F]">
            Go to dashboard
          </Link>
        </div>
      </main>
    </div>
  )
}
