import Link from 'next/link'
import { notFound } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowLeft, ArrowUpRight, Building2, ThumbsUp } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { getAgencyPackages } from '@/lib/supabase/queries'
import { PackageCard } from '@/components/package-card'
import { PackageCarousel } from '@/components/package-carousel'
import { MobileMenu } from '@/components/liquid-glass/mobile-menu'
import { toggleAgencyRecommendation } from './actions'

export const instant = false

export default async function PublicAgencyProfilePage({ params }: { params: Promise<{ id: string }> }) {
  await connection()
  const { id } = await params
  const supabase = await createClient()
  const { data: agency } = await supabase
    .from('tour_agency_public_profiles')
    .select('id, agency_name, company_bio, avatar_url, recommendation_count')
    .eq('id', id)
    .maybeSingle()
  if (!agency) notFound()

  const [packages, reviewsResult, authResult] = await Promise.all([
    getAgencyPackages(id),
    supabase
      .from('reviews')
      .select('id, rating, comment, created_at')
      .eq('reviewee_id', id)
      .order('created_at', { ascending: false })
      .limit(9),
    supabase.auth.getUser(),
  ])

  const user = authResult.data.user
  const { data: userProfile } = user
    ? await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
    : { data: null }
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
    <div className="min-h-screen bg-[#F4F2EC] text-[#202B25]">
      <header className="bg-[#163A2E] text-[#F2ECD8]">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="text-lg font-semibold" style={{ fontFamily: 'var(--font-fraunces)' }}>Beyond Tropics</Link>
          <Link href="/packages" className="hidden items-center gap-1.5 text-sm text-[#F2ECD8] hover:text-white md:inline-flex">Explore tours <ArrowUpRight className="h-4 w-4" /></Link>
          <MobileMenu user={user ? { id: user.id } : null} profile={userProfile} tone="dark" links={[{ href: '/packages', label: 'Explore tours' }]} />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-12">
        <Link href="/packages" className="inline-flex items-center gap-2 text-sm text-[#637166] hover:text-[#163A2E]"><ArrowLeft className="h-4 w-4" /> Back to tours</Link>
        <section className="mt-6 flex flex-col gap-6 border-b border-[#C7C4B8] pb-8 sm:flex-row sm:items-center">
          <AgencyAvatar name={agency.agency_name} src={agency.avatar_url} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase text-[#A25D49]">Local tour agency</p>
            <h1 className="mt-1 text-3xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>{agency.agency_name}</h1>
            {agency.company_bio && <p className="mt-3 max-w-3xl text-sm leading-6 text-[#566359]">{agency.company_bio}</p>}
          </div>
          <div className="flex items-center gap-4 sm:justify-end">
            <div className="text-right"><p className="text-2xl font-semibold text-[#284A36]">{recommendationCount.toLocaleString('en-MY')}</p><p className="text-xs text-[#68736A]">recommendations</p></div>
            {averageRating !== null && <div className="border-l border-[#D5D2C7] pl-4 text-right"><p className="text-2xl font-semibold text-[#284A36]">{averageRating.toFixed(1)}</p><p className="text-xs text-[#68736A]">guest rating</p></div>}
          </div>
        </section>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#647067]">{packages.length} published {packages.length === 1 ? 'package' : 'packages'}</p>
          {canRecommend ? (
            <form action={toggleAgencyRecommendation.bind(null, agency.id)}>
              <button type="submit" aria-pressed={Boolean(existingRecommendation)} className={`inline-flex h-10 items-center gap-2 border px-4 text-sm font-medium ${existingRecommendation ? 'border-[#2E7D5B] bg-[#E4EFE6] text-[#245F47]' : 'border-[#D3B0A3] bg-white text-[#914B3A] hover:bg-[#FCF2ED]'}`}>
                <ThumbsUp className="h-4 w-4" />{existingRecommendation ? 'Recommended' : 'Recommend agency'}
              </button>
            </form>
          ) : !user ? (
            <Link href={`/auth/login?next=%2Fagencies%2F${agency.id}`} className="text-sm font-medium text-[#2E7D5B] hover:underline">Log in as a guest to recommend</Link>
          ) : null}
        </div>

        <section className="mt-7" aria-label="Agency tour packages">
          <PackageCarousel
            title="Tour packages"
            emptyState={<p className="py-12 text-center text-sm text-[#6A756C]">This agency has not published packages yet.</p>}
          >
            {packages.map((pkg) => <PackageCard key={pkg.id} pkg={pkg} />)}
          </PackageCarousel>
        </section>

        <section className="mt-12 border-t border-[#C7C4B8] pt-8">
          <div className="flex items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase text-[#A25D49]">Explorer feedback</p><h2 className="mt-1 text-2xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>Reviews</h2></div><span className="text-sm text-[#68736A]">{reviews.length} recent</span></div>
          {reviews.length ? <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{reviews.map((review, index) => <article key={review.id} className="border-t-2 bg-white px-4 py-4" style={{ borderColor: ['#2E7D5B', '#C46B50', '#637A92'][index % 3] }}><div className="flex items-center justify-between gap-3"><p className="text-sm font-medium text-[#304339]">Guest review</p><p className="text-sm font-semibold text-[#80562E]">{review.rating}/5</p></div><p className="mt-3 text-sm leading-5 text-[#4D5951]">{review.comment || 'This guest left a rating without a written comment.'}</p><p className="mt-3 text-xs text-[#878A82]">{new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(review.created_at))}</p></article>)}</div> : <p className="mt-4 border-y border-[#D5D2C7] py-8 text-sm text-[#747A72]">Reviews will appear after completed bookings.</p>}
        </section>
      </main>
    </div>
  )
}

function AgencyAvatar({ name, src }: { name: string; src: string | null }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={`${name} profile`} className="h-24 w-24 shrink-0 rounded-full bg-[#D8E0D7] object-cover" />
  }
  return <span aria-hidden="true" className="grid h-24 w-24 shrink-0 place-items-center rounded-full bg-[#3F7560] text-white"><Building2 className="h-9 w-9" /></span>
}
