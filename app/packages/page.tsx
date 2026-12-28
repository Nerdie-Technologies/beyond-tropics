import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { PackageCard } from '@/components/package-card'
import { PackageCarousel } from '@/components/package-carousel'
import { PackageFilters } from '@/components/package-filters'
import { getFilteredPackages, getDistinctLocations } from '@/lib/supabase/queries'

export const instant = false

type SearchParams = Promise<{
  q?: string
  location?: string
  minPrice?: string
  maxPrice?: string
  languages?: string | string[]
}>

// Note on filtering: location/price/text search run as real WHERE clauses in
// getFilteredPackages (fast, scales fine). The language filter applies to
// tour_guides.badge_languages, which only reaches this query as a joined/
// embedded column rather than a plain column on tour_packages, so it's
// filtered in JS after fetch instead of relying on PostgREST's embedded-
// resource filter syntax. Fine at MVP catalog size; worth moving to a DB
// view or RPC if the catalog grows large enough for this to matter.

export default async function ExplorerDiscoveryPage({ searchParams }: { searchParams: SearchParams }) {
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
    }),
    getDistinctLocations(),
  ])

  return (
    <div className="min-h-screen bg-[#F2ECD8] text-[#1C2420]">
      <SiteHeader />

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold text-[#163A2E]" style={{ fontFamily: 'var(--font-fraunces)' }}>
          Explore tours in Malaysia
        </h1>
        <p className="mt-2 text-sm text-[#1C2420]/70">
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
            }}
          />

          <div className="min-w-0">
            <PackageCarousel
              title="Tours"
              emptyState={
                <div className="flex items-center justify-center p-10 text-center text-sm text-[#1C2420]/60">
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
      </div>

      <SiteFooter />
    </div>
  )
}
