import Link from 'next/link'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { Link2, Lock, NotebookPen, Pin, Search, Users } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import type { NoteSummary } from '@/lib/notes'
import { LinkCard } from './link-card'
import { NewNote } from './new-note'

export const metadata = { title: 'My notes · Beyond Tropics', robots: { index: false } }

type Props = { searchParams: Promise<{ q?: string | string[]; kind?: string | string[]; tag?: string | string[] }> }
const one = (value: string | string[] | undefined) => (typeof value === 'string' ? value : '')
const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' })

export default async function NotesPage({ searchParams }: Props) {
  await connection()
  const [search, supabase, user, profile] = await Promise.all([searchParams, getSupabase(), getViewer(), getViewerProfile()])
  if (!user) redirect('/auth/login?next=%2Fnotes')
  const isGuide = profile?.role === 'tour_guide'
  const query = one(search.q).trim().slice(0, 80)
  const kind = one(search.kind) === 'link' ? 'link' : one(search.kind) === 'note' ? 'note' : null
  const tag = one(search.tag).trim().toLowerCase().slice(0, 40)

  let request = supabase
    .from('guide_notes')
    .select('id, kind, title, body, url, preview_title, preview_description, preview_image, preview_site, tags, pinned, updated_at')
    .eq('owner_id', user.id)
  if (kind) request = request.eq('kind', kind)
  if (tag) request = request.contains('tags', [tag])
  if (query) {
    const pattern = `%${query.replace(/[%_,().*\\]/g, ' ')}%`
    request = request.or(`title.ilike.${pattern},body.ilike.${pattern},url.ilike.${pattern},preview_title.ilike.${pattern}`)
  }
  const [{ data: notes, error }, { data: shared }] = await Promise.all([
    request.order('pinned', { ascending: false }).order('updated_at', { ascending: false }).limit(200),
    supabase.rpc('notes_shared_with_me'),
  ])
  const mine = (notes ?? []) as NoteSummary[]

  const filterHref = (next: { kind?: string | null; tag?: string | null }) => {
    const params = new URLSearchParams()
    const nextKind = next.kind === undefined ? kind : next.kind
    const nextTag = next.tag === undefined ? tag : next.tag
    if (nextKind) params.set('kind', nextKind)
    if (nextTag) params.set('tag', nextTag)
    if (query) params.set('q', query)
    return `/notes${params.size ? `?${params}` : ''}`
  }

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <p className="type-eyebrow text-clay">Private to you</p>
        <h1 className="mt-1 text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>My notes</h1>
        <p className="mt-1 flex items-center gap-1 text-sm text-quiet"><Lock className="h-3.5 w-3.5" /> Nobody else can see your notes, links or files unless you share one with them.</p>

        {isGuide ? <>
          {error ? <p className="mt-8 text-sm text-quiet">Notes will be ready shortly.</p> : <NewNote />}

          <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
            <nav aria-label="Show" className="flex flex-wrap gap-2">
              {[[null, 'Everything'], ['note', 'Notes'], ['link', 'Saved links']].map(([value, label]) => <Link key={label} href={filterHref({ kind: value })} aria-current={kind === value ? 'true' : undefined} className="press rounded-full border border-line bg-surface px-4 py-1.5 text-sm text-body aria-[current]:border-leaf aria-[current]:bg-good aria-[current]:text-leaf">{label}</Link>)}
              {tag && <Link href={filterHref({ tag: null })} className="rounded-full border border-leaf bg-good px-4 py-1.5 text-sm text-leaf">#{tag} ✕</Link>}
            </nav>
            <form action="/notes" className="relative">
              {kind && <input type="hidden" name="kind" value={kind} />}
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
              <input name="q" defaultValue={query} placeholder="Search your notes" aria-label="Search your notes" className="h-10 w-64 rounded-full border border-line bg-surface pl-9 pr-4 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none" />
            </form>
          </div>

          {mine.length ? <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {mine.map((note) => <li key={note.id} className="glass-panel flex flex-col p-4">
              <Link href={`/notes/${note.id}`} className="group">
                <p className="flex items-center gap-2 text-xs text-quiet">{note.pinned && <Pin className="h-3.5 w-3.5 text-clay" aria-label="Pinned" />}{note.kind === 'link' ? <><Link2 className="h-3.5 w-3.5" /> Saved link</> : <><NotebookPen className="h-3.5 w-3.5" /> Note</>} · {dateFormat.format(new Date(note.updated_at))}</p>
                <h2 className="mt-1 font-semibold text-ink group-hover:text-leaf">{note.title}</h2>
                {note.body && <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm text-soft">{note.body}</p>}
              </Link>
              {note.url && <div className="mt-3"><LinkCard url={note.url} title={note.preview_title} description={note.preview_description} image={note.preview_image} site={note.preview_site} compact /></div>}
              {note.tags.length > 0 && <p className="mt-3 flex flex-wrap gap-1">{note.tags.map((item) => <Link key={item} href={filterHref({ tag: item })} className="rounded-full bg-inset px-2 py-0.5 text-xs text-soft hover:text-leaf">#{item}</Link>)}</p>}
            </li>)}
          </ul> : !error && <p className="mt-6 border-y border-dashed border-line py-10 text-center text-sm text-quiet">{query || kind || tag ? 'No notes match.' : 'Write your first note or save a link above.'}</p>}
        </> : <p className="mt-6 text-sm text-quiet">Tour guides can keep private notes and saved links here. Notes other guides share with you show below.</p>}

        {(shared?.length ?? 0) > 0 && <section aria-labelledby="shared-heading" className="mt-12">
          <h2 id="shared-heading" className="flex items-center gap-2 text-lg font-semibold text-ink"><Users className="h-5 w-5" /> Shared with you</h2>
          <ul className="mt-3 grid gap-4 sm:grid-cols-2">
            {shared!.map((note) => <li key={note.id} className="glass-panel p-4">
              <Link href={`/notes/${note.id}`} className="group block">
                <p className="text-xs text-quiet">From {note.owner_name} · {dateFormat.format(new Date(note.updated_at))}</p>
                <h3 className="mt-1 font-semibold text-ink group-hover:text-leaf">{note.title}</h3>
                {note.body && <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm text-soft">{note.body}</p>}
              </Link>
              {note.url && <div className="mt-3"><LinkCard url={note.url} title={note.preview_title} description={note.preview_description} image={note.preview_image} site={note.preview_site} compact /></div>}
            </li>)}
          </ul>
        </section>}
      </main>
    </div>
  )
}
