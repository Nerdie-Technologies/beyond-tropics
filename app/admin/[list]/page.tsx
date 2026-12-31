import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowLeft, Search } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { ADMIN_LISTS, type AdminRow } from '@/lib/supabase/admin-lists'
import type { AccountStatus } from '@/lib/supabase/database.types'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { AccountControls, ContactControls, CorrectionControls, FeatureControls, ReviewControls, StatusBadge, StoryControls } from '../account-controls'

const PAGE_SIZE = 25
const STATUSES: AccountStatus[] = ['active', 'suspended', 'banned']
const TONES = { good: 'bg-good text-leaf', warn: 'bg-warn text-amber', bad: 'bg-bad text-danger' }

type Props = {
  params: Promise<{ list: string }>
  searchParams: Promise<{ q?: string | string[]; status?: string | string[]; featured?: string | string[]; page?: string | string[] }>
}

export default async function AdminListPage({ params, searchParams }: Props) {
  await connection()
  const [{ list: slug }, search, supabase, user] = await Promise.all([params, searchParams, getSupabase(), getViewer()])
  if (!user) redirect(`/auth/login?next=%2Fadmin%2F${encodeURIComponent(slug)}`)
  if ((await getViewerProfile())?.role !== 'admin') redirect('/onboarding')

  const list = Object.hasOwn(ADMIN_LISTS, slug) ? ADMIN_LISTS[slug] : undefined
  if (!list) notFound()

  const query = typeof search.q === 'string' ? search.q.trim().slice(0, 80) : ''
  const status = slug === 'accounts' ? STATUSES.find((value) => value === search.status) ?? null : null
  const featured = slug === 'packages' && search.featured === '1'
  const page = Math.max(1, Math.trunc(Number(search.page)) || 1)
  const from = (page - 1) * PAGE_SIZE
  const { rows, total } = await list.load(supabase, { query, status, featured, from, to: from + PAGE_SIZE - 1 })
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  function hrefFor(changes: { page?: number; status?: AccountStatus | null; featured?: boolean }) {
    const next = new URLSearchParams()
    if (query) next.set('q', query)
    const nextStatus = changes.status === undefined ? status : changes.status
    if (nextStatus) next.set('status', nextStatus)
    if (changes.featured ?? featured) next.set('featured', '1')
    if (changes.page && changes.page > 1) next.set('page', String(changes.page))
    return `/admin/${slug}${next.size ? `?${next}` : ''}`
  }

  return (
    <div className="min-h-screen text-body">
      <AppHeader />

      <main className="page-shell py-8">
        <Link href="/admin" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> Administration</Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="type-h1 text-ink">{list.title}</h1>
            <p className="mt-1 text-sm text-quiet">{total.toLocaleString('en-MY')} {query ? 'found' : 'in total'}</p>
          </div>
          <form role="search" className="relative w-full sm:w-72">
            {status && <input type="hidden" name="status" value={status} />}
            {featured && <input type="hidden" name="featured" value="1" />}
            <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input type="search" name="q" defaultValue={query} aria-label={list.searchLabel} placeholder={list.searchLabel} className="h-10 w-full rounded-full border border-line bg-surface pl-10 pr-4 text-sm text-body placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/25" />
          </form>
        </div>

        {slug === 'accounts' && (
          <nav aria-label="Account status" className="mt-6 flex flex-wrap gap-2">
            {[null, ...STATUSES].map((value) => (
              <Link key={value ?? 'all'} href={hrefFor({ status: value })} aria-current={value === status ? 'true' : undefined} className="press rounded-full border border-line bg-surface px-4 py-2 text-sm capitalize text-body hover:border-leaf aria-[current]:border-leaf aria-[current]:bg-good aria-[current]:text-leaf">{value ?? 'All'}</Link>
            ))}
          </nav>
        )}

        {slug === 'packages' && (
          <nav aria-label="Which packages" className="mt-6 flex flex-wrap gap-2">
            {[false, true].map((value) => (
              <Link key={String(value)} href={hrefFor({ featured: value })} aria-current={value === featured ? 'true' : undefined} className="press rounded-full border border-line bg-surface px-4 py-2 text-sm text-body hover:border-leaf aria-[current]:border-leaf aria-[current]:bg-good aria-[current]:text-leaf">{value ? 'Featured' : 'All'}</Link>
            ))}
          </nav>
        )}

        <section aria-label={list.title} className="glass-panel mt-6">
          {rows.length ? <ul className="divide-y divide-line-soft">{rows.map((row) => <Row key={row.id} row={row} />)}</ul> : (
            <p className="px-4 sm:px-6 py-12 text-center text-sm text-quiet">{query ? `Nothing matches “${query}”.` : slug === 'review' ? 'No one is waiting for a decision.' : featured ? 'No tours are featured. Choose some from “All”.' : 'Nothing here yet.'}</p>
          )}
        </section>

        {pages > 1 && (
          <nav aria-label="Pages" className="mt-6 flex items-center justify-between text-sm">
            {page > 1 ? <Link href={hrefFor({ page: page - 1 })} className="font-medium text-leaf hover:underline">Previous</Link> : <span />}
            <span className="text-quiet">Page {page} of {pages}</span>
            {page < pages ? <Link href={hrefFor({ page: page + 1 })} className="font-medium text-leaf hover:underline">Next</Link> : <span />}
          </nav>
        )}
      </main>
    </div>
  )
}

function Row({ row }: { row: AdminRow }) {
  return (
    <li className="flex flex-col justify-between gap-4 px-4 sm:px-6 py-4 lg:flex-row lg:items-center">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          {row.href ? <Link href={row.href} className="font-medium text-ink hover:underline">{row.title}</Link> : <p className="font-medium text-ink">{row.title}</p>}
          {row.badge && <span className={`rounded-full px-2 py-1 text-xs font-medium capitalize ${TONES[row.badge.tone]}`}>{row.badge.label}</span>}
          {row.account && <StatusBadge status={row.account.status} />}
        </div>
        <p className="mt-1 text-sm text-quiet">{row.detail}</p>
        {row.body && <p className="mt-2 max-w-3xl whitespace-pre-line text-sm text-soft">{row.body}</p>}
      </div>
      <div className="flex shrink-0 flex-wrap gap-2">
        {row.review && <ReviewControls id={row.id} kind={row.review} />}
        {row.feature && <FeatureControls id={row.id} title={row.title} {...row.feature} />}
        {row.story && <StoryControls id={row.id} hidden={row.story.hidden} />}
        {row.contact && <ContactControls id={row.id} {...row.contact} />}
        {row.correction && <CorrectionControls id={row.id} undone={row.correction.undone} />}
        {row.account && <AccountControls userId={row.account.id} status={row.account.status} />}
      </div>
    </li>
  )
}
