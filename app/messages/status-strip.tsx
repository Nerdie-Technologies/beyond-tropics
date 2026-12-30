'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { ChevronLeft, ChevronRight, Eye, ImagePlus, LoaderCircle, Plus, Trash2 } from 'lucide-react'
import { Modal } from '@/components/modal'
import { createClient } from '@/lib/supabase/client'
import { STATUS_BACKGROUND_CLASS, STATUS_BACKGROUNDS, STATUS_BUCKET, type StatusBackground } from '@/lib/chat'
import { preparePhoto } from '@/lib/uploads'
import { deleteStatus, listStatusViewers, markStatusViewed, postStatus } from './actions'

export type StatusItem = {
  id: string
  authorId: string
  authorName: string
  avatarUrl: string | null
  kind: 'text' | 'photo'
  body: string
  background: StatusBackground
  photoUrl: string | null
  createdAt: string
  expiresAt: string
  seen: boolean
  viewCount: number | null
}

const timeFormat = new Intl.DateTimeFormat('en-MY', { timeStyle: 'short' })
const BACKGROUND_NAMES: Record<StatusBackground, string> = { leaf: 'Green', clay: 'Clay', coral: 'Coral', forest: 'Forest', ink: 'Dark' }

/**
 * Status updates: a short text or photo that disappears after 24 hours,
 * seen by the people you share a chat with.
 */
export function StatusStrip({ currentUserId, statuses }: { currentUserId: string; statuses: StatusItem[] }) {
  const [viewing, setViewing] = useState<string | null>(null)
  const [composing, setComposing] = useState(false)

  const authors: { id: string; name: string; avatarUrl: string | null; items: StatusItem[] }[] = []
  for (const status of statuses) {
    const author = authors.find((entry) => entry.id === status.authorId)
    if (author) author.items.push(status)
    else authors.push({ id: status.authorId, name: status.authorName, avatarUrl: status.avatarUrl, items: [status] })
  }
  const mine = authors.find((author) => author.id === currentUserId)
  const others = authors.filter((author) => author.id !== currentUserId)
  const open = authors.find((author) => author.id === viewing)

  return (
    <section aria-labelledby="status-heading" className="mt-6">
      <h2 id="status-heading" className="text-sm font-medium text-soft">Status <span className="font-normal text-faint">· updates disappear after 24 hours</span></h2>
      <div className="mt-2 flex gap-4 overflow-x-auto pb-2">
        <div className="flex w-16 shrink-0 flex-col items-center gap-1">
          <button type="button" onClick={() => (mine ? setViewing(currentUserId) : setComposing(true))} className="press relative grid h-14 w-14 place-items-center overflow-hidden rounded-full border-2 border-dashed border-line bg-inset text-soft" aria-label={mine ? 'See your status' : 'Add a status update'}>
            {mine ? <Avatar name="You" url={mine.avatarUrl} /> : <Plus className="h-5 w-5" />}
          </button>
          <span className="w-full truncate text-center text-xs text-body">{mine ? 'My status' : 'Add status'}</span>
          {mine && <button type="button" onClick={() => setComposing(true)} className="text-[11px] font-medium text-leaf hover:underline">Add more</button>}
        </div>
        {others.map((author) => {
          const unseen = author.items.some((item) => !item.seen)
          return <div key={author.id} className="flex w-16 shrink-0 flex-col items-center gap-1">
            <button type="button" onClick={() => setViewing(author.id)} className={`press grid h-14 w-14 place-items-center overflow-hidden rounded-full border-2 p-0.5 ${unseen ? 'border-coral-fill' : 'border-line'}`} aria-label={`See ${author.name}’s status${unseen ? ', new' : ''}`}>
              <Avatar name={author.name} url={author.avatarUrl} />
            </button>
            <span className="w-full truncate text-center text-xs text-body">{author.name}</span>
          </div>
        })}
        {!others.length && <p className="self-center text-xs text-quiet">Updates from people you share a chat with show here.</p>}
      </div>

      {open && <StatusViewer key={open.id} author={open} own={open.id === currentUserId} onClose={() => setViewing(null)} />}
      <StatusComposer open={composing} currentUserId={currentUserId} onClose={() => setComposing(false)} />
    </section>
  )
}

function Avatar({ name, url }: { name: string; url: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (url) return <img src={url} alt="" className="h-full w-full rounded-full object-cover" />
  return <span className="grid h-full w-full place-items-center rounded-full bg-inset text-sm font-semibold text-soft">{name.slice(0, 1).toUpperCase()}</span>
}

function StatusViewer({ author, own, onClose }: { author: { name: string; items: StatusItem[] }; own: boolean; onClose: () => void }) {
  const firstUnseen = author.items.findIndex((item) => !item.seen)
  const [index, setIndex] = useState(own || firstUnseen < 0 ? 0 : firstUnseen)
  const [viewers, setViewers] = useState<{ name: string; viewedAt: string }[] | null>(null)
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const item = author.items[Math.min(index, author.items.length - 1)]
  const marked = useRef(new Set<string>())

  useEffect(() => {
    if (!item || own || marked.current.has(item.id)) return
    marked.current.add(item.id)
    void markStatusViewed(item.id).catch(() => {})
  }, [item, own])

  if (!item) return null

  function remove() {
    if (!window.confirm('Delete this status update?')) return
    startTransition(async () => {
      const result = await deleteStatus(item.id).catch(() => ({ error: 'The update could not be deleted.' }))
      if (result.error) setError(result.error)
      else onClose()
    })
  }

  return (
    <Modal open onClose={onClose} eyebrow={`${timeFormat.format(new Date(item.createdAt))} · ${index + 1} of ${author.items.length}`} title={own ? 'My status' : author.name}
      footer={<>
        {own && <button type="button" onClick={() => startTransition(async () => setViewers(await listStatusViewers(item.id)))} className="press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm text-body hover:bg-inset"><Eye className="h-4 w-4" /> Seen by {item.viewCount ?? 0}</button>}
        {own && <button type="button" disabled={pending} onClick={remove} className="press inline-flex h-10 items-center gap-2 rounded-full border border-danger px-4 text-sm text-danger hover:bg-bad disabled:opacity-50"><Trash2 className="h-4 w-4" /> Delete</button>}
        <button type="button" disabled={index === 0} onClick={() => { setViewers(null); setIndex(index - 1) }} className="press grid h-10 w-10 place-items-center rounded-full border border-line disabled:opacity-40" aria-label="Previous update"><ChevronLeft className="h-4 w-4" /></button>
        <button type="button" disabled={index >= author.items.length - 1} onClick={() => { setViewers(null); setIndex(index + 1) }} className="press grid h-10 w-10 place-items-center rounded-full border border-line disabled:opacity-40" aria-label="Next update"><ChevronRight className="h-4 w-4" /></button>
      </>}>
      {item.kind === 'photo'
        ? <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {item.photoUrl ? <img src={item.photoUrl} alt={item.body || 'Status photo'} className="max-h-[60vh] w-full rounded-2xl bg-inset object-contain" /> : <p className="text-sm text-quiet">This photo is no longer available.</p>}
            {item.body && <figcaption className="mt-2 whitespace-pre-wrap break-words text-sm text-body">{item.body}</figcaption>}
          </figure>
        : <p className={`grid min-h-56 place-items-center whitespace-pre-wrap break-words rounded-2xl p-6 text-center text-xl font-medium leading-snug ${STATUS_BACKGROUND_CLASS[item.background]}`}>{item.body}</p>}
      {viewers && <div className="mt-4">
        <p className="text-xs font-medium text-soft">Seen by</p>
        {viewers.length ? <ul className="mt-1 space-y-1 text-sm text-body">{viewers.map((viewer) => <li key={`${viewer.name}-${viewer.viewedAt}`}>{viewer.name} <span className="text-xs text-faint">{timeFormat.format(new Date(viewer.viewedAt))}</span></li>)}</ul> : <p className="mt-1 text-sm text-quiet">Nobody yet.</p>}
      </div>}
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </Modal>
  )
}

function StatusComposer({ open, currentUserId, onClose }: { open: boolean; currentUserId: string; onClose: () => void }) {
  const [text, setText] = useState('')
  const [background, setBackground] = useState<StatusBackground>('leaf')
  const [photo, setPhoto] = useState<{ blob: Blob; preview: string } | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.preview) }, [photo])

  async function choose(file: File | undefined) {
    if (fileRef.current) fileRef.current.value = ''
    if (!file) return
    setError('')
    try {
      const blob = await preparePhoto(file, 1600)
      setPhoto({ blob, preview: URL.createObjectURL(blob) })
    } catch {
      setError('This photo could not be read. Try a JPG, PNG or WebP photo.')
    }
  }

  async function post() {
    setError('')
    setBusy(true)
    let result: { error?: string; success?: string }
    if (photo) {
      const path = `${currentUserId}/${crypto.randomUUID()}.jpg`
      const { error: uploadError } = await createClient().storage.from(STATUS_BUCKET).upload(path, photo.blob, { contentType: 'image/jpeg', upsert: false })
      result = uploadError ? { error: uploadError.message } : await postStatus({ kind: 'photo', body: text, photoPath: path }).catch(() => ({ error: 'The update could not be posted.' }))
    } else {
      result = await postStatus({ kind: 'text', body: text, background }).catch(() => ({ error: 'The update could not be posted.' }))
    }
    setBusy(false)
    if (result.error) return setError(result.error)
    setText('')
    setPhoto(null)
    onClose()
  }

  return (
    <Modal open={open} onClose={onClose} eyebrow="Seen by people you share a chat with" title="New status update"
      footer={<button type="button" disabled={busy || (!photo && !text.trim())} onClick={() => void post()} className="press inline-flex h-10 items-center gap-2 rounded-full bg-brand px-6 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50">{busy && <LoaderCircle className="h-4 w-4 animate-spin" />} Post for 24 hours</button>}>
      {photo
        // eslint-disable-next-line @next/next/no-img-element
        ? <div className="relative"><img src={photo.preview} alt="Chosen photo" className="max-h-72 w-full rounded-2xl bg-inset object-contain" /><button type="button" onClick={() => setPhoto(null)} className="mt-2 text-sm text-quiet hover:text-ink">Remove photo</button></div>
        : <p className={`grid min-h-32 place-items-center whitespace-pre-wrap break-words rounded-2xl p-4 text-center text-lg font-medium ${STATUS_BACKGROUND_CLASS[background]}`}>{text || 'Your update'}</p>}
      <label className="mt-4 block space-y-1 text-xs font-medium text-soft">{photo ? 'Caption (optional)' : 'What’s happening?'}
        <textarea value={text} onChange={(event) => setText(event.target.value)} maxLength={500} rows={3} className="w-full rounded-xl border border-line bg-surface px-4 py-2 text-sm text-ink focus:border-leaf focus:outline-none" placeholder="Waiting at the jetty, see you soon!" />
      </label>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        {!photo && <fieldset className="flex items-center gap-2"><legend className="sr-only">Background</legend>
          {STATUS_BACKGROUNDS.map((choice) => <button key={choice} type="button" onClick={() => setBackground(choice)} aria-pressed={background === choice} aria-label={BACKGROUND_NAMES[choice]} className={`h-8 w-8 rounded-full ${STATUS_BACKGROUND_CLASS[choice]} ${background === choice ? 'ring-2 ring-offset-2 ring-leaf' : ''}`} />)}
        </fieldset>}
        <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden onChange={(event) => void choose(event.target.files?.[0])} />
        <button type="button" onClick={() => fileRef.current?.click()} className="press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm text-body hover:bg-inset"><ImagePlus className="h-4 w-4" /> {photo ? 'Choose another photo' : 'Add a photo'}</button>
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </Modal>
  )
}
