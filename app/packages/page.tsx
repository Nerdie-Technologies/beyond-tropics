import { Suspense } from 'react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { PackageCard } from '@/components/package-card'
import { PackageCarousel } from '@/components/package-carousel'
import { PackageFilters } from '@/components/package-filters'
import { getFilteredPackages, getDistinctLocations } from '@/lib/supabase/queries'

type SearchParams = Promise<{
  q?: string
  location?: string
  minPrice?: string
  maxPrice?: string
  languages?: string | string[]
  muslimFriendly?: string
}>

export default function ExplorerDiscoveryPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="min-h-screen text-body">
      <SiteHeader />

      <div className="page-shell py-10">
        <h1 className="type-h1 text-ink">
          Explore tours in Malaysia
        </h1>
        <Suspense fallback={<TourResultsSkeleton />}>
          <TourResults searchParams={searchParams} />
        </Suspense>
      </div>

      <SiteFooter />
    </div>
  )
}

function TourResultsSkeleton() {
  return (
    <div role="status" aria-label="Loading tours" className="mt-8 grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] 2xl:grid-cols-[20rem_minmax(0,1fr)]">
      <div className="skeleton hidden h-[34rem] lg:block" />
      <div className="skeleton h-[34rem]" />
    </div>
  )
}

async function TourResults({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams

  const languages = Array.isArray(sp.languages) ? sp.languages : sp.languages ? [sp.languages] : []
  const minPrice = sp.minPrice ? Number(sp.minPrice) : undefined
  const maxPrice = sp.maxPrice ? Number(sp.maxPrice) : undefined

  const [packages, locations] = await Promise.all([
    getFilteredPackages({
      q: sp.q || undefined,
      location: sp.location || undefined,
      minPrice: Number.isFinite(minPrice) ? minPrice : undefined,
      maxPrice: Number.isFinite(maxPrice) ? maxPrice : undefined,
      languages: languages.length ? languages : undefined,
      muslimFriendly: sp.muslimFriendly === '1',
    }),
    getDistinctLocations(),
  ])

  return (
    <>
      <p className="type-lead mt-2 text-soft">
        {packages.length} {packages.length === 1 ? 'tour' : 'tours'} match your filters
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)] 2xl:grid-cols-[20rem_minmax(0,1fr)]">
        <PackageFilters
          locations={locations}
          current={{
            q: sp.q,
            location: sp.location,
            minPrice: sp.minPrice,
            maxPrice: sp.maxPrice,
            languages,
            muslimFriendly: sp.muslimFriendly === '1',
          }}
        />

        <div className="min-w-0">
          <PackageCarousel
            title="Tours"
            emptyState={
              <div className="flex items-center justify-center p-10 text-center text-sm text-body/60">
                No tours match your filters yet. Try widening your price range or clearing a filter.
              </div>
            }
          >
            {packages.map((pkg) => (
              <PackageCard key={pkg.id} pkg={pkg} />
            ))}
          </PackageCarousel>
        </div>
      </div>
    </>
  )
}
