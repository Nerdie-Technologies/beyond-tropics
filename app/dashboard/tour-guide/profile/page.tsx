import { AppHeader } from '@/components/app-header'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { ShieldCheck, Star } from 'lucide-react'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { RecommendedBy } from '@/components/recommended-by'
import { getGuideRecommendations } from '@/lib/supabase/queries'
import { sortRates } from '@/lib/guide-rates'
import { RateManager } from './rate-manager'
import { ProfilePhotoManager } from '@/components/profile-photo-manager'
import { PayoutSettings } from '@/components/payout-settings'
import { ContactDetails } from '@/components/contact-details'
import Link from 'next/link'

export default async function TourGuideProfilePage() {
  await connection()
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])

  if (!user) redirect('/auth/login?next=%2Fdashboard%2Ftour-guide%2Fprofile')

  const [profile, { data: guide }, recommendations, { data: rates }] = await Promise.all([
    getViewerProfile(),
    supabase
      .from('tour_guides')
      .select('tg_license_number, badge_languages, employment_type, target_markets, bio, verification_status, average_rating, total_reviews')
      .eq('id', user.id)
      .maybeSingle(),
    getGuideRecommendations(supabase, user.id),
    supabase.from('guide_rates').select('id, service, label, price_rmy, unit, note').eq('tour_guide_id', user.id),
  ])
  if (profile?.role !== 'tour_guide') redirect('/onboarding')

  if (!guide) redirect('/onboarding/tour-guide')

  const activeBadges = guide.verification_status === 'verified' ? 'bg-good text-leaf' : 'bg-warn text-amber'

  return (
    <div className="min-h-screen text-body">
      <AppHeader />

      <main className="page-shell py-8 lg:py-10">
        <section className="flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-center">
          <ProfilePhotoManager name={profile.full_name ?? 'Tour guide'} avatarUrl={profile.avatar_url} avatarPath={profile.avatar_path} />
          <div className="min-w-0 flex-1">
            <p className="type-eyebrow text-quiet">Tour guide profile</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h1 className="type-h1 text-ink">{profile.full_name ?? 'Tour guide'}</h1>
              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium ${activeBadges}`}>
                <ShieldCheck className="h-4 w-4" /> {guide.verification_status === 'verified' ? 'Verified' : 'Verification pending'}
              </span>
            </div>
            <p className="mt-2 text-sm text-soft">License {guide.tg_license_number} <span className="px-2 text-faint">/</span> {guide.employment_type.replace('_', ' ')}</p>
            {profile.phone && <p className="mt-1 text-sm text-soft">Phone {profile.phone}</p>}
            <div className="mt-4 flex flex-wrap gap-2">
              {guide.badge_languages.map((language) => <span key={language} className="border border-line px-2 py-1 text-xs text-body">{language}</span>)}
              {guide.target_markets.map((market) => <span key={market} className="border border-danger px-2 py-1 text-xs text-clay">{market}</span>)}
            </div>
          </div>
          <div className="text-right">
            <p className="flex items-center justify-end gap-2 text-2xl font-semibold text-ink">
              <Star className="h-5 w-5 fill-coral text-coral" /> {Number(guide.average_rating).toFixed(1)}
            </p>
            <p className="mt-1 text-sm text-quiet">{guide.total_reviews} guest reviews</p>
          </div>
        </section>

        <div className="mt-8 grid items-start gap-6 xl:grid-cols-2">
        <section aria-label="Recommendations" className="flex flex-wrap items-center justify-between gap-4 glass-panel p-6">
          <RecommendedBy {...recommendations} />
          {guide.verification_status === 'verified' && <Link href={`/guides/${user.id}`} className="text-sm font-medium text-leaf hover:underline">View public profile</Link>}
        </section>

        {guide.bio && (
          <section className="glass-panel p-6">
            <p className="type-eyebrow text-clay">About me</p>
            <p className="mt-2 text-sm leading-6 text-soft">{guide.bio}</p>
          </section>
        )}

        <ContactDetails />

        <RateManager rates={sortRates(rates ?? [])} />

        <PayoutSettings />
        </div>

        <div className="mt-8 flex justify-end gap-4">
          <Link href="/dashboard/tour-guide" className="inline-flex h-10 items-center gap-2 bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover rounded-full press">
            Go to dashboard
          </Link>
        </div>
      </main>
    </div>
  )
}
