'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Download, FileText, LoaderCircle, Pin, PinOff, RefreshCw, Share2, Trash2, Upload, X } from 'lucide-react'
import { inputClass, labelClass, outlineClass, primaryClass } from '@/components/form-classes'
import { formatBytes } from '@/lib/chat'
import { MAX_NOTE_FILE_BYTES, NOTE_FILE_ACCEPT, NOTE_FILE_TYPES, NOTES_BUCKET } from '@/lib/notes'
import { createClient } from '@/lib/supabase/client'
import { LinkCard } from '../link-card'
import { addNoteFile, deleteNote, deleteNoteFile, saveNote, setNotePinned, shareNote, unshareNote } from '../actions'

export type NoteFile = { id: string; name: string; type: string; size: number; url: string | null }
type EditableNote = {
  id: string; kind: 'note' | 'link'; title: string; body: string; url: string | null; tags: string[]; pinned: boolean
  previewTitle: string; previewDescription: string; previewImage: string | null; previewSite: string
}

export function NoteEditor({ note, ownerId, files, shares }: { note: EditableNote; ownerId: string; files: NoteFile[]; shares: { userId: string; name: string }[] }) {
  const router = useRouter()
  const [title, setTitle] = useState(note.title)
  const [body, setBody] = useState(note.body)
  const [url, setUrl] = useState(note.url ?? '')
  const [tags, setTags] = useState(note.tags.join(', '))
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [uploading, setUploading] = useState('')
  const [pending, startTransition] = useTransition()
  const fileRef = useRef<HTMLInputElement>(null)

  const run = (task: () => Promise<{ error?: string; success?: string }>, after?: () => void) => {
    setError('')
    setMessage('')
    startTransition(async () => {
      const result = await task().catch((): { error?: string; success?: string } => ({ error: 'That did not work. Try again.' }))
      if (result.error) return setError(result.error)
      if (result.success) setMessage(result.success)
      after?.()
      router.refresh()
    })
  }

  const input = () => ({
    kind: note.kind,
    title,
    body,
    url: url.trim(),
    tags: tags.split(',').map((tag) => tag.trim().replace(/^#/, '')).filter(Boolean),
  })

  async function upload(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = ''
    if (!file) return
    setError('')
    const type = (file.type || (file.name.endsWith('.md') ? 'text/markdown' : '')).toLowerCase()
    const extension = NOTE_FILE_TYPES[type]
    if (!extension) return setError('This kind of file can’t be kept here. Try a photo, PDF, document, audio or video file.')
    if (file.size > MAX_NOTE_FILE_BYTES) return setError('Files must be 20 MB or smaller.')
    setUploading(`Uploading ${file.name}…`)
    const path = `${ownerId}/${note.id}/${crypto.randomUUID()}.${extension}`
    const { error: uploadError } = await createClient().storage.from(NOTES_BUCKET).upload(path, file, { contentType: type, upsert: false })
    if (uploadError) {
      setUploading('')
      return setError(uploadError.message)
    }
    const result = await addNoteFile({ noteId: note.id, path, name: file.name.slice(0, 200), type, size: file.size }).catch(() => ({ error: 'The file could not be added.' }))
    setUploading('')
    if (result.error) return setError(result.error)
    router.refresh()
  }

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold text-ink">{note.kind === 'link' ? 'Saved link' : 'Note'}</h1>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={pending} onClick={() => run(() => setNotePinned(note.id, !note.pinned))} className={outlineClass}>{note.pinned ? <><PinOff className="h-4 w-4" /> Unpin</> : <><Pin className="h-4 w-4" /> Pin to top</>}</button>
          <button type="button" disabled={pending} onClick={() => { if (window.confirm('Delete this note and its files for good?')) run(() => deleteNote(note.id), () => router.replace('/notes')) }} className="press inline-flex h-10 items-center gap-2 rounded-full border border-danger px-4 text-sm font-medium text-danger hover:bg-bad disabled:opacity-50"><Trash2 className="h-4 w-4" /> Delete</button>
        </div>
      </div>

      <div className="glass-panel space-y-4 p-4 sm:p-6">
        <label className={labelClass}><span>Title</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} className={inputClass} /></label>
        {(note.kind === 'link' || note.url) && <label className={labelClass}><span>Link</span><input value={url} onChange={(event) => setUrl(event.target.value)} type="url" placeholder="https://" className={inputClass} /></label>}
        {note.url && <LinkCard url={note.url} title={note.previewTitle} description={note.previewDescription} image={note.previewImage} site={note.previewSite} />}
        <label className={labelClass}><span>{note.kind === 'link' ? 'Description' : 'Note'}</span><textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={20000} rows={note.kind === 'link' ? 4 : 14} className={inputClass} /></label>
        <label className={labelClass}><span>Tags, separated by commas</span><input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="penang, food, rainy-day" className={inputClass} /></label>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={pending} onClick={() => run(() => saveNote(note.id, input(), url.trim() !== (note.url ?? '')))} className={primaryClass}>{pending && <LoaderCircle className="h-4 w-4 animate-spin" />} Save</button>
          {url.trim() && <button type="button" disabled={pending} onClick={() => run(() => saveNote(note.id, input(), true))} className={outlineClass}><RefreshCw className="h-4 w-4" /> Refresh preview</button>}
        </div>
      </div>

      <section className="glass-panel p-4 sm:p-6" aria-labelledby="note-files">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="note-files" className="font-semibold text-ink">Files</h2>
          <input ref={fileRef} type="file" accept={NOTE_FILE_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden onChange={(event) => void upload(event.target.files?.[0])} />
          <button type="button" disabled={Boolean(uploading)} onClick={() => fileRef.current?.click()} className={outlineClass}>{uploading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {uploading || 'Upload a file'}</button>
        </div>
        {files.length ? <ul className="mt-4 space-y-2">{files.map((file) => <li key={file.id} className="flex items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
          <FileText className="h-5 w-5 shrink-0 text-leaf" />
          <span className="min-w-0 flex-1"><span className="block truncate text-sm text-ink">{file.name}</span><span className="text-xs text-quiet">{formatBytes(file.size)}</span></span>
          {file.url && <a href={file.url} target="_blank" rel="noopener noreferrer" download={file.name} aria-label={`Download ${file.name}`} className="press grid h-9 w-9 place-items-center rounded-full text-quiet hover:bg-inset hover:text-ink"><Download className="h-4 w-4" /></a>}
          <button type="button" disabled={pending} onClick={() => { if (window.confirm(`Delete ${file.name}?`)) run(() => deleteNoteFile(file.id)) }} aria-label={`Delete ${file.name}`} className="press grid h-9 w-9 place-items-center rounded-full text-quiet hover:bg-inset hover:text-danger"><Trash2 className="h-4 w-4" /></button>
        </li>)}</ul> : <p className="mt-2 text-sm text-quiet">Photos, PDFs, documents, audio and video up to 20 MB each.</p>}
      </section>

      <section className="glass-panel p-4 sm:p-6" aria-labelledby="note-sharing">
        <h2 id="note-sharing" className="flex items-center gap-2 font-semibold text-ink"><Share2 className="h-4 w-4" /> Sharing</h2>
        <p className="mt-1 text-sm text-quiet">{shares.length ? 'These people can read this note and its files. They can’t change them.' : 'Only you can see this note.'}</p>
        {shares.length > 0 && <ul className="mt-3 flex flex-wrap gap-2">{shares.map((share) => <li key={share.userId} className="inline-flex items-center gap-1 rounded-full border border-line bg-surface py-1 pl-3 pr-1 text-sm text-body">
          {share.name}
          <button type="button" disabled={pending} onClick={() => run(() => unshareNote(note.id, share.userId))} aria-label={`Stop sharing with ${share.name}`} className="press grid h-7 w-7 place-items-center rounded-full hover:bg-inset"><X className="h-3.5 w-3.5" /></button>
        </li>)}</ul>}
        <form onSubmit={(event) => { event.preventDefault(); run(() => shareNote(note.id, email), () => setEmail('')) }} className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
          <label className={`${labelClass} flex-1`}><span>Share with the account that uses this email</span><input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required placeholder="guide@example.com" className={inputClass} /></label>
          <button type="submit" disabled={pending} className={outlineClass}>Share</button>
        </form>
      </section>

      {message && <p role="status" className="text-sm text-leaf">{message}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  )
}

export function LeaveSharedNote({ noteId, userId }: { noteId: string; userId: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState('')
  return (
    <div className="mt-8">
      <button type="button" disabled={pending} onClick={() => startTransition(async () => {
        const result = await unshareNote(noteId, userId).catch(() => ({ error: 'That did not work. Try again.' }))
        if (result.error) setError(result.error)
        else router.replace('/notes')
      })} className={outlineClass}>Remove from my list</button>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  )
}
