import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { connection } from 'next/server'
import { ArrowLeft, Download, FileText, Lock } from 'lucide-react'
import { AppHeader } from '@/components/app-header'
import { formatBytes } from '@/lib/chat'
import { NOTES_BUCKET } from '@/lib/notes'
import { getSupabase, getViewer } from '@/lib/supabase/session'
import { LinkCard } from '../link-card'
import { LeaveSharedNote, NoteEditor, type NoteFile } from './note-editor'

export const metadata = { title: 'Note · Beyond Tropics', robots: { index: false } }

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium', timeStyle: 'short' })

export default async function NotePage({ params }: { params: Promise<{ id: string }> }) {
  await connection()
  const [{ id }, supabase, user] = await Promise.all([params, getSupabase(), getViewer()])
  if (!user) redirect(`/auth/login?next=${encodeURIComponent(`/notes/${id}`)}`)
  if (!UUID.test(id)) notFound()

  // Row-level security returns the note only to its owner and the people it is shared with.
  const [{ data: note }, { data: fileRows }] = await Promise.all([
    supabase.from('guide_notes').select('id, owner_id, kind, title, body, url, preview_title, preview_description, preview_image, preview_site, tags, pinned, updated_at').eq('id', id).maybeSingle(),
    supabase.from('guide_note_files').select('id, path, name, mime_type, size_bytes, created_at').eq('note_id', id).order('created_at'),
  ])
  if (!note) notFound()
  const own = note.owner_id === user.id
  const paths = (fileRows ?? []).map((file) => file.path)
  const [{ data: signed }, { data: shares }] = await Promise.all([
    paths.length ? supabase.storage.from(NOTES_BUCKET).createSignedUrls(paths, 60 * 60) : Promise.resolve({ data: [] as { path: string | null; signedUrl: string }[] }),
    own ? supabase.rpc('guide_note_share_list', { p_note_id: id }) : Promise.resolve({ data: [] as { user_id: string; display_name: string; created_at: string }[] }),
  ])
  const urlByPath = new Map((signed ?? []).flatMap((item) => (item.path && item.signedUrl ? [[item.path, item.signedUrl] as const] : [])))
  const files: NoteFile[] = (fileRows ?? []).map((file) => ({ id: file.id, name: file.name, type: file.mime_type, size: file.size_bytes, url: urlByPath.get(file.path) ?? null }))

  return (
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <Link href="/notes" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> My notes</Link>
        {own
          ? <NoteEditor
              note={{ id: note.id, kind: note.kind, title: note.title, body: note.body, url: note.url, tags: note.tags, pinned: note.pinned,
                previewTitle: note.preview_title, previewDescription: note.preview_description, previewImage: note.preview_image, previewSite: note.preview_site }}
              ownerId={user.id}
              files={files}
              shares={(shares ?? []).map((share) => ({ userId: share.user_id, name: share.display_name }))}
            />
          : <article className="mt-6">
              <p className="flex items-center gap-1 text-xs text-quiet"><Lock className="h-3.5 w-3.5" /> Shared with you · updated {dateFormat.format(new Date(note.updated_at))}</p>
              <h1 className="mt-1 text-2xl font-semibold text-ink">{note.title}</h1>
              {note.url && <div className="mt-4"><LinkCard url={note.url} title={note.preview_title} description={note.preview_description} image={note.preview_image} site={note.preview_site} /></div>}
              {note.body && <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-6 text-body">{note.body}</p>}
              {files.length > 0 && <ul className="mt-6 space-y-2">{files.map((file) => <li key={file.id}>
                {file.url ? <a href={file.url} target="_blank" rel="noopener noreferrer" download={file.name} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 hover:border-leaf"><FileText className="h-5 w-5 text-leaf" /><span className="min-w-0 flex-1 truncate text-sm text-ink">{file.name}</span><span className="text-xs text-quiet">{formatBytes(file.size)}</span><Download className="h-4 w-4 text-quiet" /></a> : <span className="text-sm text-quiet">{file.name} is not available.</span>}
              </li>)}</ul>}
              <LeaveSharedNote noteId={note.id} userId={user.id} />
            </article>}
      </main>
    </div>
  )
}
