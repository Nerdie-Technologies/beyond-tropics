import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { FilePlus2, Lock } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { outlineClass, primaryClass } from '@/components/form-classes'
import { getSupabase, getViewer } from '@/lib/supabase/session'
import { AUDIENCE_LABELS, CATEGORY_INFO, WIKI_STATUS_LABELS } from '@/lib/wiki'
import type { WikiAudience, WikiCategory, WikiStatus } from '@/lib/supabase/database.types'

export const metadata = { title: 'Write for the wiki · Beyond Tropics', robots: { index: false } }

const TONES: Record<WikiStatus, string> = { draft: 'bg-inset text-soft', review: 'bg-warn text-amber', published: 'bg-good text-leaf', archived: 'bg-inset text-quiet' }
type Row = { id: string; slug: string; title: string; category: WikiCategory; audience: WikiAudience; status: WikiStatus; byline: string; review_note: string; updated_at: string }
const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' })

export default async function WikiWritePage() {
  await connection()
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])
  if (!user) redirect('/auth/login?next=%2Fwiki%2Fwrite')
  const { data: role } = await supabase.rpc('wiki_role')

  if (!role) {
    return (
      <div className="min-h-screen bg-canvas text-body">
        <AppHeader />
        <main className="mx-auto max-w-3xl px-4 py-16 text-center sm:px-6">
          <h1 className="text-2xl font-semibold text-ink">Writing for the wiki</h1>
          <p className="mt-2 text-sm text-quiet">Verified tour guides and administrators can add history, culture and directions to the travel wiki.</p>
          <Link href="/wiki" className={`${outlineClass} mt-6`}>Read the wiki</Link>
        </main>
      </div>
    )
  }

  const columns = 'id, slug, title, category, audience, status, byline, review_note, updated_at'
  const [{ data: mine }, { data: waiting }] = await Promise.all([
    supabase.from('wiki_entries').select(columns).eq('author_id', user.id).order('updated_at', { ascending: false }).limit(200),
    role === 'admin'
      ? supabase.from('wiki_entries').select(columns).eq('status', 'review').order('updated_at', { ascending: true }).limit(100)
      : Promise.resolve({ data: [] as Row[] }),
  ])

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Write for the wiki</h1>
            <p className="mt-1 max-w-2xl text-sm text-quiet">
              {role === 'admin'
                ? 'Review entries guides send in, and publish them for everyone.'
                : 'Entries for everyone are published after an administrator reviews them. Entries for tour guides go live as soon as you publish them.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/wiki" className={outlineClass}>Read the wiki</Link>
            <Link href="/wiki/write/new" className={primaryClass}><FilePlus2 className="h-4 w-4" /> New entry</Link>
          </div>
        </div>

        {role === 'admin' && <EntryTable title="Waiting for review" rows={(waiting ?? []) as Row[]} empty="Nothing is waiting for review." showWriter />}
        <EntryTable title="Your entries" rows={(mine ?? []) as Row[]} empty="You haven’t written an entry yet." />
      </main>
    </div>
  )
}

function EntryTable({ title, rows, empty, showWriter = false }: { title: string; rows: Row[]; empty: string; showWriter?: boolean }) {
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      {rows.length ? <ul className="glass-panel mt-3 divide-y divide-line-soft overflow-hidden">
        {rows.map((row) => <li key={row.id}><Link href={`/wiki/write/${row.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 hover:bg-inset/60">
          <span className="min-w-0">
            <span className="block truncate font-medium text-ink">{row.title}</span>
            <span className="mt-0.5 block text-xs text-quiet">{CATEGORY_INFO[row.category].label} · {row.audience === 'guides' && <Lock className="mr-0.5 inline h-3 w-3" />}{AUDIENCE_LABELS[row.audience]}{showWriter ? ` · ${row.byline}` : ''} · {dateFormat.format(new Date(row.updated_at))}</span>
            {row.review_note && !showWriter && row.status === 'draft' && <span className="mt-1 block text-xs text-amber">Note: {row.review_note}</span>}
          </span>
          <span className={`rounded-full px-3 py-1 text-xs font-medium ${TONES[row.status]}`}>{WIKI_STATUS_LABELS[row.status]}</span>
        </Link></li>)}
      </ul> : <p className="mt-3 text-sm text-quiet">{empty}</p>}
    </section>
  )
}
