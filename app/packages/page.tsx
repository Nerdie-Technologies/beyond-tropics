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
    <div className="min-h-screen bg-sand text-body">
      <SiteHeader />

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>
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
    <div role="status" aria-label="Loading tours" className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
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
      <p className="mt-2 text-sm text-body/70">
        {packages.length} {packages.length === 1 ? 'tour' : 'tours'} match your filters
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[260px_1fr]">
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
