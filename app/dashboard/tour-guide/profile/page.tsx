import { AppHeader } from '@/components/app-header'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { ShieldCheck, Star } from 'lucide-react'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { RecommendedBy } from '@/components/recommended-by'
import { getGuideRecommendations } from '@/lib/supabase/queries'
import { ProfilePhotoManager } from '@/components/profile-photo-manager'
import Link from 'next/link'

export default async function TourGuideProfilePage() {
  await connection()
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])

  if (!user) redirect('/auth/login?next=%2Fdashboard%2Ftour-guide%2Fprofile')

  const [profile, { data: guide }, recommendations] = await Promise.all([
    getViewerProfile(),
    supabase
      .from('tour_guides')
      .select('tg_license_number, badge_languages, employment_type, target_markets, bio, verification_status, average_rating, total_reviews')
      .eq('id', user.id)
      .maybeSingle(),
    getGuideRecommendations(supabase, user.id),
  ])
  if (profile?.role !== 'tour_guide') redirect('/onboarding')

  if (!guide) redirect('/onboarding/tour-guide')

  const activeBadges = guide.verification_status === 'verified' ? 'bg-good text-leaf' : 'bg-warn text-amber'

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader role="tour_guide" links={[{ href: '/dashboard/tour-guide', label: 'Dashboard' }, { href: '/messages', label: 'Messages' }]} />

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-10">
        <section className="flex flex-col gap-5 border-b border-line pb-7 sm:flex-row sm:items-center">
          <ProfilePhotoManager name={profile.full_name ?? 'Tour guide'} avatarUrl={profile.avatar_url} avatarPath={profile.avatar_path} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase text-quiet">Tour guide profile</p>
            <div className="mt-1 flex flex-wrap items-center gap-2.5">
              <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{profile.full_name ?? 'Tour guide'}</h1>
              <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${activeBadges}`}>
                <ShieldCheck className="h-3.5 w-3.5" /> {guide.verification_status === 'verified' ? 'Verified' : 'Verification pending'}
              </span>
            </div>
            <p className="mt-2 text-sm text-soft">License {guide.tg_license_number} <span className="px-1.5 text-faint">/</span> {guide.employment_type.replace('_', ' ')}</p>
            {profile.phone && <p className="mt-1 text-sm text-soft">Phone {profile.phone}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {guide.badge_languages.map((language) => <span key={language} className="border border-line px-2 py-1 text-xs text-body">{language}</span>)}
              {guide.target_markets.map((market) => <span key={market} className="border border-danger px-2 py-1 text-xs text-clay">{market}</span>)}
            </div>
          </div>
          <div className="text-right">
            <p className="flex items-center justify-end gap-1.5 text-2xl font-semibold text-ink">
              <Star className="h-5 w-5 fill-coral text-coral" /> {Number(guide.average_rating).toFixed(1)}
            </p>
            <p className="mt-1 text-sm text-quiet">{guide.total_reviews} guest reviews</p>
          </div>
        </section>

        <section aria-label="Recommendations" className="mt-8 flex flex-wrap items-center justify-between gap-4 glass-panel p-6">
          <RecommendedBy {...recommendations} />
          {guide.verification_status === 'verified' && <Link href={`/guides/${user.id}`} className="text-sm font-medium text-leaf hover:underline">View public profile</Link>}
        </section>

        {guide.bio && (
          <section className="mt-8 glass-panel p-6">
            <p className="text-xs font-semibold uppercase text-clay">About me</p>
            <p className="mt-2 text-sm leading-6 text-soft">{guide.bio}</p>
          </section>
        )}

        <section className="mt-8 grid grid-cols-2 divide-x divide-line border-b border-line py-5 sm:grid-cols-4">
          <div className="px-4 first:pl-0 last:pr-0 sm:px-5">
            <p className="text-xs text-quiet">License</p>
            <p className="mt-1 text-sm font-semibold text-ink">{guide.tg_license_number}</p>
          </div>
          <div className="px-4 first:pl-0 last:pr-0 sm:px-5">
            <p className="text-xs text-quiet">Employment</p>
            <p className="mt-1 text-sm font-semibold text-ink">{guide.employment_type.replace('_', ' ')}</p>
          </div>
          <div className="px-4 first:pl-0 last:pr-0 sm:px-5">
            <p className="text-xs text-quiet">Languages</p>
            <p className="mt-1 text-sm font-semibold text-ink">{guide.badge_languages.join(', ') || '—'}</p>
          </div>
          <div className="px-4 first:pl-0 last:pr-0 sm:px-5">
            <p className="text-xs text-quiet">Target markets</p>
            <p className="mt-1 text-sm font-semibold text-ink">{guide.target_markets.join(', ') || '—'}</p>
          </div>
        </section>

        <div className="mt-8 flex justify-end gap-3">
          <Link href="/dashboard/tour-guide" className="inline-flex h-10 items-center gap-2 bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover rounded-full press">
            Go to dashboard
          </Link>
        </div>
      </main>
    </div>
  )
}
