import Link from 'next/link'
import { Suspense, type ReactNode } from 'react'
import { Search } from 'lucide-react'
import { BusinessCard } from '@/components/business-card'
import { DirectoryAdCard } from '@/components/directory-ad'
import { PackageCarousel } from '@/components/package-carousel'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { getBusinessCategories, getDirectoryAds, getDirectoryLocations, getFeaturedBusinesses, searchBusinesses } from '@/lib/supabase/directory'

export const metadata = {
  title: 'Local businesses · Beyond Tropics',
  description: 'Food stalls, homestays, craft shops and other local businesses across Malaysia, picked by the Beyond Tropics team.',
}

type SearchParams = Promise<{ q?: string | string[]; category?: string | string[]; location?: string | string[]; muslimFriendly?: string | string[] }>

/** Ads appear after this many businesses in the results. */
const FEED_AD_EVERY = 6

const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value : undefined)

export default function DirectoryPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="min-h-screen bg-canvas text-body">
      <SiteHeader />
      <main className="mx-auto min-h-[60vh] max-w-6xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Local businesses</h1>
        <p className="mt-2 max-w-2xl text-sm text-quiet">Places to eat, stay, shop and unwind, run by people who live there.</p>
        <Suspense fallback={<div role="status" aria-label="Loading businesses" className="skeleton mt-8 h-[36rem]" />}>
          <Directory searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}

async function Directory({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams
  const q = one(sp.q)?.trim().slice(0, 80) ?? ''
  const category = one(sp.category) ?? ''
  const location = one(sp.location) ?? ''
  const muslimFriendly = one(sp.muslimFriendly) === '1'
  const filtering = Boolean(q || category || location || muslimFriendly)

  const [categories, locations, businesses, featured, banners, feedAds] = await Promise.all([
    getBusinessCategories(),
    getDirectoryLocations(),
    searchBusinesses({ q, category, location, muslimFriendly }),
    getFeaturedBusinesses(),
    getDirectoryAds('directory_banner'),
    getDirectoryAds('directory_feed'),
  ])
  const activeCategory = categories.find((item) => item.slug === category)

  function hrefFor(changes: { category?: string | null }) {
    const next = new URLSearchParams()
    if (q) next.set('q', q)
    const nextCategory = changes.category === undefined ? category : changes.category
    if (nextCategory) next.set('category', nextCategory)
    if (location) next.set('location', location)
    if (muslimFriendly) next.set('muslimFriendly', '1')
    return `/directory${next.size ? `?${next}` : ''}`
  }

  // Results with an advert after every few businesses, cycling through the running ones.
  const cells: ReactNode[] = []
  businesses.forEach((business, index) => {
    cells.push(<BusinessCard key={business.id} business={business} />)
    const ad = feedAds.length ? feedAds[Math.floor(index / FEED_AD_EVERY) % feedAds.length] : undefined
    if (ad && (index + 1) % FEED_AD_EVERY === 0 && index + 1 < businesses.length) cells.push(<DirectoryAdCard key={`ad-${index}`} ad={ad} />)
  })
  if (feedAds.length && businesses.length > 0 && businesses.length < FEED_AD_EVERY) cells.push(<DirectoryAdCard key="ad-end" ad={feedAds[0]} />)

  return (
    <>
      <form method="GET" action="/directory" role="search" className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        {category && <input type="hidden" name="category" value={category} />}
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
          <input type="search" name="q" defaultValue={q} aria-label="Search businesses" placeholder="Search by name, food, craft or town" className="h-11 w-full rounded-full border border-line bg-surface pl-9 pr-4 text-sm text-body placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/25" />
        </div>
        <select name="location" defaultValue={location} aria-label="Location" className="h-11 rounded-full border border-line bg-surface px-4 text-sm text-body focus:border-leaf focus:outline-none">
          <option value="">Anywhere</option>
          {locations.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm text-body"><input type="checkbox" name="muslimFriendly" value="1" defaultChecked={muslimFriendly} className="h-4 w-4" /> Muslim-friendly</label>
        <button type="submit" className="press h-11 rounded-full bg-leaf-fill px-5 text-sm font-medium text-white hover:bg-leaf-hover">Search</button>
      </form>

      {categories.length > 0 && (
        <nav aria-label="Categories" className="mt-5 flex flex-wrap gap-2">
          {[null, ...categories].map((item) => (
            <Link key={item?.id ?? 'all'} href={hrefFor({ category: item?.slug ?? null })} aria-current={(item?.slug ?? '') === category ? 'true' : undefined} className="press rounded-full border border-line bg-surface px-4 py-1.5 text-sm text-body hover:border-leaf aria-[current]:border-leaf aria-[current]:bg-good aria-[current]:text-leaf">
              {item?.name ?? 'All'}
            </Link>
          ))}
        </nav>
      )}

      {banners[0] && <div className="mt-8"><DirectoryAdCard ad={banners[0]} wide /></div>}

      {!filtering && featured.length > 0 && (
        <div className="mt-8">
          <PackageCarousel title="Featured businesses" subtitle="Selected by the Beyond Tropics team" itemLabel="businesses">
            {featured.map((business) => <BusinessCard key={business.id} business={business} featured />)}
          </PackageCarousel>
        </div>
      )}

      <section aria-labelledby="results-title" className="mt-10">
        <h2 id="results-title" className="text-xl font-semibold text-ink">{activeCategory?.name ?? (filtering ? 'Results' : 'All businesses')}</h2>
        <p className="mt-1 text-sm text-quiet">{businesses.length} {businesses.length === 1 ? 'business' : 'businesses'}{q && ` matching “${q}”`}{location && ` in ${location}`}</p>
        {businesses.length ? (
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{cells}</div>
        ) : (
          <div className="mt-6 border-y border-dashed border-line py-14 text-center">
            <p className="font-medium text-ink">{filtering ? 'Nothing matches yet' : 'No businesses listed yet'}</p>
            <p className="mt-1 text-sm text-quiet">{filtering ? 'Try another word or clear a filter.' : 'The Beyond Tropics team is adding local businesses. Check back soon.'}</p>
            {filtering && <Link href="/directory" className="mt-3 inline-block text-sm font-medium text-leaf hover:underline">Show all businesses</Link>}
          </div>
        )}
      </section>
    </>
  )
}
