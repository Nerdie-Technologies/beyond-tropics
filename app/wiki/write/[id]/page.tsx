import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowLeft } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { getSupabase, getViewer } from '@/lib/supabase/session'
import { parseWikiLinks } from '@/lib/wiki'
import { WikiEditor, type EditorEntry } from './wiki-editor'

export const metadata = { title: 'Edit wiki entry · Beyond Tropics', robots: { index: false } }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default async function WikiEditPage({ params }: { params: Promise<{ id: string }> }) {
  await connection()
  const [{ id }, supabase, user] = await Promise.all([params, getSupabase(), getViewer()])
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(`/wiki/write/${id}`)}`)
  const { data: role } = await supabase.rpc('wiki_role')
  if (!role) redirect('/wiki/write')

  let entry: EditorEntry | null = null
  if (id !== 'new') {
    if (!UUID.test(id)) notFound()
    const { data } = await supabase.from('wiki_entries').select('id, slug, category, audience, title, summary, body, place, state, links, status, review_note, author_id').eq('id', id).maybeSingle()
    if (!data) notFound()
    if (role !== 'admin' && data.author_id !== user.id) redirect(`/wiki/${data.slug}`)
    entry = { ...data, links: parseWikiLinks(data.links) }
  }

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Link href="/wiki/write" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> Your wiki entries</Link>
        <WikiEditor entry={entry} isAdmin={role === 'admin'} />
      </main>
    </div>
  )
}
