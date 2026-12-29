import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowLeft, Plus, Search } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { malaysiaToday } from '@/lib/guide-analytics'
import { AD_PLACEMENTS } from '@/lib/directory'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { deleteCategory, removeFeaturedBusiness, saveCategory, setAdActive, setBusinessPublished } from './actions'
import { DeleteButton, FeatureForm } from './controls'

const TABS = [
  { value: 'businesses', label: 'Businesses' },
  { value: 'featured', label: 'Featured' },
  { value: 'ads', label: 'Adverts' },
  { value: 'categories', label: 'Categories' },
] as const
type Tab = (typeof TABS)[number]['value']

const TONES = { good: 'bg-good text-leaf', warn: 'bg-warn text-amber', bad: 'bg-bad text-danger', quiet: 'bg-inset text-quiet' }
const pill = 'press rounded-full border border-line bg-surface px-4 py-1.5 text-sm text-body hover:border-leaf aria-[current]:border-leaf aria-[current]:bg-good aria-[current]:text-leaf'
const small = 'press inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-medium'
const field = 'h-9 rounded-xl border border-line bg-surface px-2 text-sm text-ink focus:border-leaf focus:outline-none'
const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' })
const formatDay = (day: string) => dateFormat.format(new Date(`${day}T12:00:00`))
const like = (query: string) => `%${query.replace(/[%_\\]/g, '\\$&')}%`

/** Whether a dated spot or advert is showing today. */
function period(today: string, startsOn: string, endsOn: string | null) {
  if (startsOn > today) return { label: `Starts ${formatDay(startsOn)}`, tone: 'warn' as const }
  if (endsOn && endsOn < today) return { label: `Ended ${formatDay(endsOn)}`, tone: 'quiet' as const }
  return { label: endsOn ? `Showing until ${formatDay(endsOn)}` : 'Showing, no end date', tone: 'good' as const }
}

type Props = { searchParams: Promise<{ tab?: string | string[]; q?: string | string[] }> }

export default async function AdminDirectoryPage({ searchParams }: Props) {
  await connection()
  const [search, user] = await Promise.all([searchParams, getViewer()])
  if (!user) redirect('/auth/login?next=%2Fadmin%2Fdirectory')
  if ((await getViewerProfile())?.role !== 'admin') redirect('/onboarding')

  const tab: Tab = TABS.find((item) => item.value === search.tab)?.value ?? 'businesses'
  const query = typeof search.q === 'string' ? search.q.trim().slice(0, 80) : ''

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <Link href="/admin" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> Administration</Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Local business directory</h1>
            <p className="mt-1 text-sm text-quiet">Listings, featured spots and adverts on <Link href="/directory" className="text-leaf hover:underline">the directory</Link>.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/admin/directory/new" className="press inline-flex h-10 items-center gap-1.5 rounded-full bg-leaf-fill px-5 text-sm font-medium text-white hover:bg-leaf-hover"><Plus className="h-4 w-4" />Add business</Link>
            <Link href="/admin/directory/ads/new" className="press inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-4 text-sm font-medium text-ink hover:bg-inset"><Plus className="h-4 w-4" />New advert</Link>
          </div>
        </div>

        <nav aria-label="Directory sections" className="mt-6 flex flex-wrap gap-2">
          {TABS.map((item) => <Link key={item.value} href={item.value === 'businesses' ? '/admin/directory' : `/admin/directory?tab=${item.value}`} aria-current={item.value === tab ? 'page' : undefined} className={pill}>{item.label}</Link>)}
        </nav>

        {tab === 'businesses' && <Businesses query={query} />}
        {tab === 'featured' && <Featured />}
        {tab === 'ads' && <Ads />}
        {tab === 'categories' && <Categories />}
      </main>
    </div>
  )
}

async function Businesses({ query }: { query: string }) {
  const supabase = await getSupabase()
  const today = malaysiaToday()
  let request = supabase.from('businesses').select('id, slug, name, category_id, location, area, is_published, updated_at').order('created_at', { ascending: false }).limit(200)
  if (query) request = request.ilike('name', like(query))
  const [{ data: businesses, error }, { data: categories }, { data: spots }] = await Promise.all([
    request,
    supabase.from('business_categories').select('id, name'),
    supabase.from('featured_businesses').select('business_id, starts_on, ends_on, position, note'),
  ])
  const categoryName = new Map((categories ?? []).map((category) => [category.id, category.name]))
  const spotById = new Map((spots ?? []).map((spot) => [spot.business_id, spot]))

  return (
    <>
      <form role="search" className="relative mt-5 w-full sm:w-80">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
        <input type="search" name="q" defaultValue={query} aria-label="Search businesses by name" placeholder="Search by name" className="h-10 w-full rounded-full border border-line bg-surface pl-9 pr-4 text-sm text-body placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/25" />
      </form>
      <section aria-label="Businesses" className="glass-panel mt-5">
        {error ? <SetupNeeded /> : businesses?.length ? (
          <ul className="divide-y divide-line-soft">
            {businesses.map((business) => {
              const spot = spotById.get(business.id)
              const showing = spot ? period(today, spot.starts_on, spot.ends_on) : null
              return (
                <li key={business.id} className="space-y-3 px-5 py-4">
                  <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Link href={`/admin/directory/${business.id}`} className="font-medium text-ink hover:underline">{business.name}</Link>
                        <span className={`rounded-full px-2 py-1 text-xs font-medium ${business.is_published ? TONES.good : TONES.warn}`}>{business.is_published ? 'published' : 'draft'}</span>
                        {showing && <span className={`rounded-full px-2 py-1 text-xs font-medium ${TONES[showing.tone]}`}>Featured · {showing.label}</span>}
                      </div>
                      <p className="mt-1 text-sm text-quiet">{[categoryName.get(business.category_id ?? '') ?? 'No category', [business.area, business.location].filter(Boolean).join(', '), `/directory/${business.slug}`].join(' · ')}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <Link href={`/admin/directory/${business.id}`} className={`${small} border-line text-body hover:bg-inset`}>Edit</Link>
                      {business.is_published && <Link href={`/directory/${business.slug}`} className={`${small} border-line text-body hover:bg-inset`}>View</Link>}
                      <form action={setBusinessPublished.bind(null, business.id, !business.is_published)}><button type="submit" className={`${small} ${business.is_published ? 'border-amber text-amber hover:bg-warn' : 'border-leaf/40 text-leaf hover:bg-good'}`}>{business.is_published ? 'Unpublish' : 'Publish'}</button></form>
                      {spot && <form action={removeFeaturedBusiness.bind(null, business.id)}><button type="submit" className={`${small} border-danger text-danger hover:bg-bad`}>Stop featuring</button></form>}
                    </div>
                  </div>
                  {business.is_published && <FeatureForm key={JSON.stringify(spot ?? null)} businessId={business.id} name={business.name} spot={spot ?? null} today={today} />}
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="px-5 py-12 text-center text-sm text-quiet">{query ? `Nothing matches “${query}”.` : 'No businesses yet. Choose “Add business” to list the first one.'}</p>
        )}
      </section>
    </>
  )
}

async function Featured() {
  const supabase = await getSupabase()
  const today = malaysiaToday()
  const { data: spots, error } = await supabase.from('featured_businesses').select('business_id, starts_on, ends_on, position, note').order('position').order('starts_on')
  const { data: businesses } = spots?.length
    ? await supabase.from('businesses').select('id, name, is_published').in('id', spots.map((spot) => spot.business_id))
    : { data: [] as { id: string; name: string; is_published: boolean }[] }
  const businessById = new Map((businesses ?? []).map((business) => [business.id, business]))

  return (
    <section aria-label="Featured businesses" className="glass-panel mt-5">
      <div className="border-b border-line-soft px-5 py-4">
        <p className="text-sm text-quiet">Featured businesses show first on the directory, in order, between their first and last day. Spots can be sold for a period later; for now nobody is charged.</p>
      </div>
      {error ? <SetupNeeded /> : spots?.length ? (
        <ul className="divide-y divide-line-soft">
          {spots.map((spot) => {
            const business = businessById.get(spot.business_id)
            const showing = period(today, spot.starts_on, spot.ends_on)
            return (
              <li key={spot.business_id} className="space-y-3 px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/directory/${spot.business_id}`} className="font-medium text-ink hover:underline">{business?.name ?? 'Business'}</Link>
                    <span className={`rounded-full px-2 py-1 text-xs font-medium ${TONES[showing.tone]}`}>{showing.label}</span>
                    {business && !business.is_published && <span className={`rounded-full px-2 py-1 text-xs font-medium ${TONES.warn}`}>Hidden while unpublished</span>}
                  </div>
                  <form action={removeFeaturedBusiness.bind(null, spot.business_id)}><button type="submit" className={`${small} border-danger text-danger hover:bg-bad`}>Stop featuring</button></form>
                </div>
                <FeatureForm key={JSON.stringify(spot)} businessId={spot.business_id} name={business?.name ?? 'this business'} spot={spot} today={today} />
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="px-5 py-12 text-center text-sm text-quiet">No businesses are featured. Feature one from the Businesses list.</p>
      )}
    </section>
  )
}

async function Ads() {
  const supabase = await getSupabase()
  const today = malaysiaToday()
  const { data: ads, error } = await supabase.from('directory_ads').select('id, placement, title, business_id, link_url, starts_on, ends_on, is_active, position, advertiser').order('placement').order('position')
  const placementLabel = new Map(AD_PLACEMENTS.map((placement) => [placement.value, placement.label]))

  return (
    <section aria-label="Adverts" className="glass-panel mt-5">
      <div className="border-b border-line-soft px-5 py-4">
        <p className="text-sm text-quiet">Adverts are always marked “Ad”. When several run in one place, the lowest order number shows first.</p>
      </div>
      {error ? <SetupNeeded /> : ads?.length ? (
        <ul className="divide-y divide-line-soft">
          {ads.map((ad) => {
            const showing = ad.is_active ? period(today, ad.starts_on, ad.ends_on) : { label: 'Paused', tone: 'warn' as const }
            return (
              <li key={ad.id} className="flex flex-col justify-between gap-3 px-5 py-4 lg:flex-row lg:items-center">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/directory/ads/${ad.id}`} className="font-medium text-ink hover:underline">{ad.title}</Link>
                    <span className={`rounded-full px-2 py-1 text-xs font-medium ${TONES[showing.tone]}`}>{showing.label}</span>
                  </div>
                  <p className="mt-1 text-sm text-quiet">{[placementLabel.get(ad.placement), `Order ${ad.position}`, ad.business_id ? 'Links to a listed business' : ad.link_url, ad.advertiser && `For ${ad.advertiser}`].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <Link href={`/admin/directory/ads/${ad.id}`} className={`${small} border-line text-body hover:bg-inset`}>Edit</Link>
                  <form action={setAdActive.bind(null, ad.id, !ad.is_active)}><button type="submit" className={`${small} ${ad.is_active ? 'border-amber text-amber hover:bg-warn' : 'border-leaf/40 text-leaf hover:bg-good'}`}>{ad.is_active ? 'Pause' : 'Resume'}</button></form>
                  <DeleteButton kind="ad" id={ad.id} name={ad.title} />
                </div>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="px-5 py-12 text-center text-sm text-quiet">No adverts yet. Choose “New advert” to add one.</p>
      )}
    </section>
  )
}

async function Categories() {
  const supabase = await getSupabase()
  const [{ data: categories, error }, { data: businesses }] = await Promise.all([
    supabase.from('business_categories').select('id, slug, name, position').order('position').order('name'),
    supabase.from('businesses').select('category_id').limit(1000),
  ])
  const counts = new Map<string, number>()
  for (const business of businesses ?? []) if (business.category_id) counts.set(business.category_id, (counts.get(business.category_id) ?? 0) + 1)

  return (
    <section aria-label="Categories" className="glass-panel mt-5">
      {error ? <SetupNeeded /> : (
        <ul className="divide-y divide-line-soft">
          {(categories ?? []).map((category) => (
            <li key={category.id} className="flex flex-wrap items-end justify-between gap-3 px-5 py-4">
              <form action={saveCategory.bind(null, category.id)} className="flex flex-wrap items-end gap-2 text-xs text-quiet">
                <label className="grid gap-1">Name<input name="name" required minLength={2} maxLength={60} defaultValue={category.name} className={`${field} w-56`} /></label>
                <label className="grid gap-1">Web address<input name="slug" required maxLength={60} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={category.slug} className={`${field} w-48`} /></label>
                <label className="grid gap-1">Order<input name="position" type="number" min={0} max={9999} defaultValue={category.position} className={`${field} w-20`} /></label>
                <button type="submit" className={`${small} border-line text-body hover:bg-inset`}>Save</button>
              </form>
              <div className="flex items-center gap-3 text-sm text-quiet">
                {counts.get(category.id) ?? 0} {counts.get(category.id) === 1 ? 'business' : 'businesses'}
                <form action={deleteCategory.bind(null, category.id)}><button type="submit" aria-label={`Delete ${category.name}`} className={`${small} border-danger text-danger hover:bg-bad`}>Delete</button></form>
              </div>
            </li>
          ))}
          <li className="px-5 py-4">
            <p className="mb-2 text-sm font-medium text-ink">Add a category</p>
            <form action={saveCategory.bind(null, null)} className="flex flex-wrap items-end gap-2 text-xs text-quiet">
              <label className="grid gap-1">Name<input name="name" required minLength={2} maxLength={60} className={`${field} w-56`} /></label>
              <label className="grid gap-1">Web address<input name="slug" required maxLength={60} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="street-food" className={`${field} w-48`} /></label>
              <label className="grid gap-1">Order<input name="position" type="number" min={0} max={9999} defaultValue={100} className={`${field} w-20`} /></label>
              <button type="submit" className={`${small} border-leaf/40 text-leaf hover:bg-good`}><Plus className="h-4 w-4" />Add</button>
            </form>
            <p className="mt-2 text-xs text-faint">Deleting a category keeps its businesses listed, without a category.</p>
          </li>
        </ul>
      )}
    </section>
  )
}

function SetupNeeded() {
  return <p className="px-5 py-12 text-center text-sm text-quiet">The directory could not be loaded. If it is new, the database change in migration 024 may not have been applied yet.</p>
}
