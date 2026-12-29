import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowLeft, ShieldCheck, Star, ThumbsUp } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { PackageCard } from '@/components/package-card'
import { PackageCarousel } from '@/components/package-carousel'
import { RecommendedBy } from '@/components/recommended-by'
import { getGuidePackages, getGuideRecommendations } from '@/lib/supabase/queries'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { setGuideRecommendation } from './actions'

const reviewDate = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', year: 'numeric' })

export default async function PublicGuideProfilePage({ params }: { params: Promise<{ id: string }> }) {
  await connection()
  const { id } = await params
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])

  const [{ data: guide }, packages, reviewsResult, recommendations, viewerProfile, ownRecommendation] = await Promise.all([
    supabase
      .from('tour_guide_public_details')
      .select('id, full_name, avatar_url, average_rating, total_reviews, badge_languages')
      .eq('id', id)
      .maybeSingle(),
    getGuidePackages(id),
    supabase
      .from('reviews')
      .select('id, rating, comment, created_at')
      .eq('reviewee_id', id)
      .order('created_at', { ascending: false })
      .limit(9),
    getGuideRecommendations(supabase, id),
    getViewerProfile(),
    user
      ? supabase.from('guide_recommendations').select('created_at').eq('tour_guide_id', id).eq('recommender_id', user.id).maybeSingle()
      : { data: null },
  ])
  if (!guide) notFound()

  const name = guide.full_name ?? 'Local tour guide'
  const recommended = Boolean(ownRecommendation.data)
  const reviews = reviewsResult.data ?? []

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader signedIn={Boolean(user)} role={viewerProfile?.role} links={[{ href: '/packages', label: 'Explore tours' }]} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
        <Link href="/packages" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> Back to tours</Link>
        <section className="mt-6 flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-center">
          <GuideAvatar name={name} src={guide.avatar_url} />
          <div className="min-w-0 flex-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase text-clay"><ShieldCheck className="h-4 w-4" /> Verified tour guide</p>
            <h1 className="mt-1 text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{name}</h1>
            <p className="mt-2 text-sm text-soft">{guide.badge_languages.join(' · ') || 'Languages not listed'}</p>
          </div>
          <div className="sm:text-right">
            <p className="flex items-center gap-1.5 text-2xl font-semibold text-ink sm:justify-end"><Star className="h-5 w-5 fill-coral text-coral" /> {Number(guide.average_rating).toFixed(1)}</p>
            <p className="mt-1 text-sm text-quiet">{guide.total_reviews} guest {guide.total_reviews === 1 ? 'review' : 'reviews'}</p>
          </div>
        </section>

        <section aria-label="Recommendations" className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <RecommendedBy {...recommendations} />
          {viewerProfile?.role !== 'explorer' ? <p className="text-sm text-quiet">Guests can recommend this guide from their own account.</p> : (
            <form action={setGuideRecommendation.bind(null, id, !recommended)}>
              <button type="submit" aria-pressed={recommended} className={`press inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium ${recommended ? 'border-leaf bg-good text-leaf' : 'border-line bg-surface text-ink hover:border-leaf'}`}>
                <ThumbsUp className="h-4 w-4" />{recommended ? 'Recommended' : 'Recommend this guide'}
              </button>
            </form>
          )}
        </section>

        <section className="mt-7" aria-label="Tour packages">
          <PackageCarousel title="Tour packages" emptyState={<p className="py-12 text-center text-sm text-quiet">This guide has not published packages yet.</p>}>
            {packages.map((pkg) => <PackageCard key={pkg.id} pkg={pkg} />)}
          </PackageCarousel>
        </section>

        <section aria-labelledby="guide-reviews-title" className="mt-12 border-t border-line pt-8">
          <h2 id="guide-reviews-title" className="text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Reviews</h2>
          {reviews.length ? (
            <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {reviews.map((review) => (
                <article key={review.id} className="glass-panel px-4 py-4">
                  <div className="flex items-center justify-between gap-3"><p className="text-sm font-medium text-body">Guest review</p><p className="text-sm font-semibold text-amber">{review.rating}/5</p></div>
                  <p className="mt-3 text-sm leading-5 text-soft">{review.comment || 'This guest left a rating without a written comment.'}</p>
                  <p className="mt-3 text-xs text-faint">{reviewDate.format(new Date(review.created_at))}</p>
                </article>
              ))}
            </div>
          ) : <p className="mt-4 border-y border-line py-8 text-sm text-quiet">Reviews will appear after completed bookings.</p>}
        </section>
      </main>
    </div>
  )
}

function GuideAvatar({ name, src }: { name: string; src: string | null }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={`${name} profile`} className="h-24 w-24 shrink-0 rounded-full bg-inset object-cover" />
  }
  return <span aria-hidden="true" className="grid h-24 w-24 shrink-0 place-items-center rounded-full bg-leaf-fill text-2xl font-semibold text-white">{name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()}</span>
}
