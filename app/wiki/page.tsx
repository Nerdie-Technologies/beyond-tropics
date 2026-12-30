import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import { BookOpen, Lock, MapPin, PenLine, Search } from 'lucide-react'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { getSupabase, getViewer } from '@/lib/supabase/session'
import { CATEGORY_INFO, isWikiCategory, WIKI_CATEGORIES, WIKI_PUBLIC_COLUMNS, type WikiEntry } from '@/lib/wiki'

type SearchParams = Promise<{ category?: string | string[]; for?: string | string[]; q?: string | string[] }>

export const metadata: Metadata = {
  title: 'Travel wiki · Beyond Tropics',
  description: 'Local history, culture, food, faith, architecture, folk tales and directions to popular places in Malaysia, written by tour guides.',
}

export default function WikiPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="min-h-screen bg-canvas text-body">
      <SiteHeader />
      <main className="mx-auto min-h-[60vh] max-w-6xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Travel wiki</h1>
        <p className="mt-2 text-sm text-quiet">History, culture, food, faith and how to get there, written by local tour guides.</p>
        <Suspense fallback={<div className="skeleton mt-8 h-96" />}><WikiList searchParams={searchParams} /></Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}

const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value : undefined)

async function WikiList({ searchParams }: { searchParams: SearchParams }) {
  const search = await searchParams
  const rawCategory = one(search.category)
  const category = isWikiCategory(rawCategory) ? rawCategory : null
  const query = (one(search.q) ?? '').trim().slice(0, 80)
  const viewer = await getViewer()
  const supabase = await getSupabase()
  const { data: role } = viewer ? await supabase.rpc('wiki_role') : { data: null }
  const guidesTab = Boolean(role) && one(search.for) === 'guides'

  let request = supabase.from('wiki_entries').select(WIKI_PUBLIC_COLUMNS).eq('status', 'published').eq('audience', guidesTab ? 'guides' : 'general')
  if (category) request = request.eq('category', category)
  if (query) {
    const pattern = `%${query.replace(/[%_,().*\\]/g, ' ')}%`
    request = request.or(`title.ilike.${pattern},summary.ilike.${pattern},place.ilike.${pattern},state.ilike.${pattern}`)
  }
  const { data, error } = await request.order('published_at', { ascending: false }).limit(60)
  const entries = (data ?? []) as unknown as WikiEntry[]

  const href = (next: { category?: string | null; guides?: boolean }) => {
    const params = new URLSearchParams()
    const nextCategory = next.category === undefined ? category : next.category
    if (nextCategory) params.set('category', nextCategory)
    if (next.guides ?? guidesTab) params.set('for', 'guides')
    if (query) params.set('q', query)
    return `/wiki${params.size ? `?${params}` : ''}`
  }

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        {role ? <nav aria-label="Who the entries are for" className="flex gap-2">
          <Link href={href({ guides: false })} aria-current={!guidesTab ? 'page' : undefined} className="press rounded-full border border-line px-4 py-1.5 text-sm text-body aria-[current]:border-leaf aria-[current]:bg-good aria-[current]:text-leaf">For everyone</Link>
          <Link href={href({ guides: true })} aria-current={guidesTab ? 'page' : undefined} className="press inline-flex items-center gap-1 rounded-full border border-line px-4 py-1.5 text-sm text-body aria-[current]:border-leaf aria-[current]:bg-good aria-[current]:text-leaf"><Lock className="h-3.5 w-3.5" /> For tour guides</Link>
        </nav> : <span />}
        <div className="flex flex-wrap items-center gap-2">
          <form action="/wiki" className="relative">
            {category && <input type="hidden" name="category" value={category} />}
            {guidesTab && <input type="hidden" name="for" value="guides" />}
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input name="q" defaultValue={query} placeholder="Search places and topics" aria-label="Search the wiki" className="h-10 w-64 rounded-full border border-line bg-surface pl-9 pr-4 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none" />
          </form>
          {role && <Link href="/wiki/write" className="press inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover"><PenLine className="h-4 w-4" /> Write or edit</Link>}
        </div>
      </div>

      <nav aria-label="Topics" className="mt-4 flex flex-wrap gap-2">
        {[null, ...WIKI_CATEGORIES].map((value) => (
          <Link key={value ?? 'all'} href={href({ category: value })} aria-current={value === category ? 'true' : undefined} className="press rounded-full border border-line bg-surface px-4 py-1.5 text-sm text-body hover:border-leaf aria-[current]:border-leaf aria-[current]:bg-good aria-[current]:text-leaf">
            {value ? CATEGORY_INFO[value].label : 'All topics'}
          </Link>
        ))}
      </nav>
      {category && <p className="mt-4 text-sm text-quiet">{CATEGORY_INFO[category].detail}</p>}
      {guidesTab && <p className="mt-4 text-sm text-quiet">Only signed-in tour guides can read these entries.</p>}

      {entries.length ? <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {entries.map((entry) => <li key={entry.id}>
          <Link href={`/wiki/${entry.slug}`} className="glass-panel block h-full p-5 hover:border-leaf">
            <p className="type-eyebrow text-clay">{CATEGORY_INFO[entry.category].label}</p>
            <h2 className="mt-1 text-lg font-semibold leading-snug text-ink">{entry.title}</h2>
            {(entry.place || entry.state) && <p className="mt-1 flex items-center gap-1 text-xs text-quiet"><MapPin className="h-3.5 w-3.5" /> {[entry.place, entry.state].filter(Boolean).join(', ')}</p>}
            {entry.summary && <p className="mt-2 line-clamp-3 text-sm text-soft">{entry.summary}</p>}
            <p className="mt-3 text-xs text-faint">By {entry.byline || 'a Beyond Tropics guide'}</p>
          </Link>
        </li>)}
      </ul> : <div className="mt-8 border-y border-dashed border-line py-14 text-center">
        <BookOpen className="mx-auto h-8 w-8 text-faint" />
        <p className="mt-4 font-medium text-ink">{error ? 'The wiki is not ready yet' : query ? 'No entries match your search' : 'Nothing here yet'}</p>
        <p className="mt-1 text-sm text-quiet">{error ? 'Please check back soon.' : 'Guides are adding history, culture and directions. Check back soon.'}</p>
      </div>}
    </>
  )
}
