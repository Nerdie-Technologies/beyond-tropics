import { AppHeader } from '@/components/app-header'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowLeft, Building2, ThumbsUp } from 'lucide-react'
import { getHostStories } from '@/lib/supabase/stories'
import { HostStories } from '@/components/story-card'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { getAgencyPackages } from '@/lib/supabase/queries'
import { PackageCard } from '@/components/package-card'
import { PackageCarousel } from '@/components/package-carousel'
import { toggleAgencyRecommendation } from './actions'

export default async function PublicAgencyProfilePage({ params }: { params: Promise<{ id: string }> }) {
  await connection()
  const { id } = await params
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])

  const [{ data: agency }, packages, reviewsResult, userProfile] = await Promise.all([
    supabase
    .from('tour_agency_public_profiles')
    .select('id, agency_name, company_bio, avatar_url, recommendation_count')
    .eq('id', id)
    .maybeSingle(),
    getAgencyPackages(id),
    supabase
      .from('reviews')
      .select('id, rating, comment, created_at')
      .eq('reviewee_id', id)
      .order('created_at', { ascending: false })
      .limit(9),
    getViewerProfile(),
  ])
  if (!agency) notFound()

  const canRecommend = userProfile?.role === 'explorer'
  const { data: existingRecommendation } = canRecommend
    ? await supabase
        .from('agency_recommendations')
        .select('id')
        .eq('agency_id', id)
        .eq('recommender_id', user!.id)
        .maybeSingle()
    : { data: null }
  const recommendationCount = Number(agency.recommendation_count)
  const reviews = reviewsResult.data ?? []
  const averageRating = reviews.length
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : null

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
        <Link href="/packages" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> Back to tours</Link>
        <section className="mt-6 flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-center">
          <AgencyAvatar name={agency.agency_name} src={agency.avatar_url} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase text-clay">Local tour agency</p>
            <h1 className="mt-1 text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{agency.agency_name}</h1>
            {agency.company_bio && <p className="mt-3 max-w-3xl text-sm leading-6 text-soft">{agency.company_bio}</p>}
          </div>
          <div className="flex items-center gap-4 sm:justify-end">
            <div className="text-right"><p className="text-2xl font-semibold text-ink">{recommendationCount.toLocaleString('en-MY')}</p><p className="text-xs text-quiet">recommendations</p></div>
            {averageRating !== null && <div className="border-l border-line pl-4 text-right"><p className="text-2xl font-semibold text-ink">{averageRating.toFixed(1)}</p><p className="text-xs text-quiet">guest rating</p></div>}
          </div>
        </section>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-quiet">{packages.length} published {packages.length === 1 ? 'package' : 'packages'}</p>
          {canRecommend ? (
            <form action={toggleAgencyRecommendation.bind(null, agency.id)}>
              <button type="submit" aria-pressed={Boolean(existingRecommendation)} className={`inline-flex h-10 items-center gap-2 border px-4 text-sm font-medium ${existingRecommendation ? 'border-leaf bg-good text-leaf' : 'border-danger bg-surface text-clay hover:bg-bad'} rounded-full press`}>
                <ThumbsUp className="h-4 w-4" />{existingRecommendation ? 'Recommended' : 'Recommend agency'}
              </button>
            </form>
          ) : !user ? (
            <Link href={`/auth/login?next=%2Fagencies%2F${agency.id}`} className="text-sm font-medium text-leaf hover:underline">Log in as a guest to recommend</Link>
          ) : null}
        </div>

        <section className="mt-7" aria-label="Agency tour packages">
          <PackageCarousel
            title="Tour packages"
            emptyState={<p className="py-12 text-center text-sm text-quiet">This agency has not published packages yet.</p>}
          >
            {packages.map((pkg) => <PackageCard key={pkg.id} pkg={pkg} />)}
          </PackageCarousel>
        </section>

        <section className="mt-12 border-t border-line pt-8">
          <div className="flex items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase text-clay">Explorer feedback</p><h2 className="mt-1 text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Reviews</h2></div><span className="text-sm text-quiet">{reviews.length} recent</span></div>
          {reviews.length ? <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{reviews.map((review, index) => <article key={review.id} className="border-t-2 bg-surface px-4 py-4" style={{ borderColor: ['#2E7D5B', '#C46B50', '#637A92'][index % 3] }}><div className="flex items-center justify-between gap-3"><p className="text-sm font-medium text-body">Guest review</p><p className="text-sm font-semibold text-amber">{review.rating}/5</p></div><p className="mt-3 text-sm leading-5 text-soft">{review.comment || 'This guest left a rating without a written comment.'}</p><p className="mt-3 text-xs text-faint">{new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(review.created_at))}</p></article>)}</div> : <p className="mt-4 border-y border-line py-8 text-sm text-quiet">Reviews will appear after completed bookings.</p>}
        </section>
        <HostStories stories={await getHostStories(id)} />
      </main>
    </div>
  )
}

function AgencyAvatar({ name, src }: { name: string; src: string | null }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={`${name} profile`} className="h-24 w-24 shrink-0 rounded-full bg-good object-cover" />
  }
  return <span aria-hidden="true" className="grid h-24 w-24 shrink-0 place-items-center rounded-full bg-leaf-fill text-white"><Building2 className="h-9 w-9" /></span>
}
