'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Eye, ImagePlus, Plus, Trash2 } from 'lucide-react'
import { inputClass, labelClass, outlineClass, primaryClass } from '@/components/form-classes'
import { Markdown } from '@/lib/content/markdown'
import { CONTENT_BUCKET } from '@/lib/content/media'
import { createClient } from '@/lib/supabase/client'
import type { WikiAudience, WikiCategory, WikiLink, WikiStatus } from '@/lib/supabase/database.types'
import { PHOTO_ACCEPT, preparePhoto } from '@/lib/uploads'
import { CATEGORY_INFO, MAX_WIKI_LINKS, WIKI_CATEGORIES, WIKI_STATUS_LABELS } from '@/lib/wiki'
import { deleteWikiEntry, saveWikiEntry, type WikiActionResult } from '../../actions'

export type EditorEntry = {
  id: string
  slug: string
  category: WikiCategory
  audience: WikiAudience
  title: string
  summary: string
  body: string
  place: string
  state: string
  links: WikiLink[]
  status: WikiStatus
  review_note: string
}

const STATES = ['Johor', 'Kedah', 'Kelantan', 'Melaka', 'Negeri Sembilan', 'Pahang', 'Penang', 'Perak', 'Perlis', 'Sabah', 'Sarawak', 'Selangor', 'Terengganu', 'Kuala Lumpur', 'Labuan', 'Putrajaya']

export function WikiEditor({ entry, isAdmin }: { entry: EditorEntry | null; isAdmin: boolean }) {
  const router = useRouter()
  const [form, setForm] = useState({
    category: entry?.category ?? ('cultural' as WikiCategory),
    audience: entry?.audience ?? ('general' as WikiAudience),
    title: entry?.title ?? '',
    slug: entry?.slug ?? '',
    summary: entry?.summary ?? '',
    body: entry?.body ?? '',
    place: entry?.place ?? '',
    state: entry?.state ?? '',
  })
  const [links, setLinks] = useState<WikiLink[]>(entry?.links ?? [])
  const [status, setStatus] = useState<WikiStatus>(entry?.status ?? 'draft')
  const [reviewNote, setReviewNote] = useState(entry?.review_note ?? '')
  const [preview, setPreview] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const [uploading, setUploading] = useState('')
  const bodyArea = useRef<HTMLTextAreaElement>(null)
  const photoInput = useRef<HTMLInputElement>(null)
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((current) => ({ ...current, [key]: event.target.value }))

  function save(next: WikiStatus, note?: string) {
    setError('')
    setMessage('')
    startTransition(async () => {
      const result = await saveWikiEntry(entry?.id ?? null, {
        ...form,
        links: links.filter((link) => link.url.trim()),
        status: next,
        reviewNote: isAdmin ? note ?? reviewNote : undefined,
      }).catch((): WikiActionResult => ({ error: 'The entry could not be saved. Try again.' }))
      if (result.error) return setError(result.error)
      const saved = (result.status ?? next) as WikiStatus
      setStatus(saved)
      setMessage(saved === 'published' ? 'Published.' : saved === 'review' ? 'Sent for review. An administrator will publish it.' : saved === 'archived' ? 'Archived.' : 'Saved.')
      if (!entry && result.id) router.replace(`/wiki/write/${result.id}`)
      else router.refresh()
    })
  }

  /** Puts a block on its own lines where the cursor is, or at the end. */
  function insertBlock(text: string) {
    setForm((current) => {
      const value = current.body
      const at = bodyArea.current && !preview ? bodyArea.current.selectionEnd : value.length
      const before = value.slice(0, at)
      const gap = before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : ''
      return { ...current, body: `${before}${gap}${text}\n\n${value.slice(at).replace(/^\n+/, '')}` }
    })
  }

  // Photos are stored in the entry's own folder, so the entry has to be saved once first.
  async function addPhotos(files: FileList | null) {
    if (!entry || !files?.length) return
    setError('')
    setMessage('')
    try {
      const chosen = [...files].slice(0, 10)
      for (const [index, file] of chosen.entries()) {
        setUploading(`Adding photo ${index + 1} of ${chosen.length}…`)
        const blob = await preparePhoto(file).catch(() => { throw new Error(`“${file.name}” could not be read. Try a JPG or PNG.`) })
        const path = `${entry.id}/${crypto.randomUUID()}.jpg`
        const { error: uploadError } = await createClient().storage.from(CONTENT_BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
        if (uploadError) throw new Error(uploadError.message)
        insertBlock(`![Describe the photo](${path})`)
      }
      setMessage('Photo added to the entry. Save or publish to keep it.')
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The photo could not be added.')
    } finally {
      setUploading('')
      if (photoInput.current) photoInput.current.value = ''
    }
  }

  function remove() {
    if (!entry || !window.confirm('Delete this entry for good?')) return
    startTransition(async () => {
      const result = await deleteWikiEntry(entry.id).catch(() => ({ error: 'The entry could not be deleted.' }))
      if (result.error) return setError(result.error)
      router.replace('/wiki/write')
    })
  }

  const forGuides = form.audience === 'guides'

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold text-ink">{entry ? 'Edit wiki entry' : 'New wiki entry'}</h1>
        <span className="rounded-full bg-inset px-3 py-1 text-xs font-medium text-soft">{WIKI_STATUS_LABELS[status]}</span>
      </div>
      {!isAdmin && entry?.review_note && status === 'draft' && <p className="rounded-2xl border border-amber/40 bg-warn px-4 py-2 text-sm text-body">Note from the reviewer: {entry.review_note}</p>}

      <div className="glass-panel grid gap-4 p-4 sm:grid-cols-2 sm:p-6">
        <label className={labelClass}><span>Topic</span>
          <select value={form.category} onChange={set('category')} className={inputClass}>
            {WIKI_CATEGORIES.map((category) => <option key={category} value={category}>{CATEGORY_INFO[category].label}</option>)}
          </select>
          <span className="block font-normal text-faint">{CATEGORY_INFO[form.category].detail}</span>
        </label>
        <label className={labelClass}><span>Who can read it</span>
          <select value={form.audience} onChange={set('audience')} className={inputClass}>
            <option value="general">Everyone (published after review)</option>
            <option value="guides">Tour guides only</option>
          </select>
        </label>
        <label className={`${labelClass} sm:col-span-2`}><span>Title</span>
          <input value={form.title} onChange={set('title')} maxLength={120} required placeholder="The story behind Masjid Kapitan Keling" className={inputClass} />
        </label>
        <label className={labelClass}><span>Place</span>
          <input value={form.place} onChange={set('place')} maxLength={120} placeholder="George Town" className={inputClass} />
        </label>
        <label className={labelClass}><span>State</span>
          <input value={form.state} onChange={set('state')} list="wiki-states" maxLength={60} placeholder="Penang" className={inputClass} />
          <datalist id="wiki-states">{STATES.map((state) => <option key={state} value={state} />)}</datalist>
        </label>
        <label className={`${labelClass} sm:col-span-2`}><span>Summary</span>
          <textarea value={form.summary} onChange={set('summary')} maxLength={300} rows={2} placeholder="One or two sentences shown in the list." className={inputClass} />
        </label>
        <div className="sm:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="wiki-body" className="text-xs font-medium text-soft">Entry</label>
            <div className="flex items-center gap-3">
              {entry
                ? <button type="button" disabled={Boolean(uploading)} onClick={() => photoInput.current?.click()} className="inline-flex items-center gap-1 text-xs font-medium text-leaf hover:underline disabled:opacity-50"><ImagePlus className="h-3.5 w-3.5" /> Add a photo</button>
                : <span className="text-xs text-faint">Save a draft to add photos</span>}
              <button type="button" onClick={() => setPreview((current) => !current)} className="inline-flex items-center gap-1 text-xs font-medium text-leaf hover:underline"><Eye className="h-3.5 w-3.5" /> {preview ? 'Write' : 'Preview'}</button>
            </div>
          </div>
          <input ref={photoInput} type="file" accept={PHOTO_ACCEPT} multiple aria-label="Choose photos for the entry" className="sr-only" onChange={(event) => void addPhotos(event.target.files)} />
          {preview
            ? <div className="mt-2 min-h-64 rounded-xl border border-line bg-surface p-4">{form.body ? <Markdown text={form.body} /> : <p className="text-sm text-quiet">Nothing written yet.</p>}</div>
            : <textarea ref={bodyArea} id="wiki-body" value={form.body} onChange={set('body')} maxLength={40000} rows={16} className={`${inputClass} mt-2 font-mono`} placeholder={'## History\nBuilt in 1801 by Indian Muslim traders…\n\n## Visiting\n- Dress modestly\n- Closed to visitors during prayers'} />}
          {uploading && <p aria-live="polite" className="mt-1 text-xs text-quiet">{uploading}</p>}
          <p className="mt-1 text-xs text-faint">## heading · **bold** · *italic* · - list · &gt; quote · [link text](https://…) · ![caption](photo)</p>
        </div>
        <label className={`${labelClass} sm:col-span-2`}><span>Web address</span>
          <span className="flex items-center gap-1 font-normal text-faint">/wiki/<input value={form.slug} onChange={set('slug')} maxLength={80} placeholder="made from the title" className={`${inputClass} flex-1`} /></span>
        </label>
      </div>

      <section className="glass-panel p-4 sm:p-6" aria-labelledby="wiki-links">
        <h2 id="wiki-links" className="font-semibold text-ink">Maps, videos and links</h2>
        <p className="mt-1 text-xs text-quiet">Add a Google Maps or Waze link for directions, and YouTube or Vimeo videos, which play on the page.</p>
        <ul className="mt-4 space-y-3">
          {links.map((link, index) => <li key={index} className="grid gap-2 sm:grid-cols-[8rem_1fr_1.5fr_auto] sm:items-center">
            <select value={link.kind} onChange={(event) => setLinks((current) => current.map((item, i) => (i === index ? { ...item, kind: event.target.value as WikiLink['kind'] } : item)))} aria-label="Kind of link" className={inputClass}>
              <option value="map">Map</option><option value="video">Video</option><option value="link">Link</option>
            </select>
            <input value={link.label} onChange={(event) => setLinks((current) => current.map((item, i) => (i === index ? { ...item, label: event.target.value } : item)))} maxLength={120} placeholder="Label" aria-label="Link label" className={inputClass} />
            <input value={link.url} onChange={(event) => setLinks((current) => current.map((item, i) => (i === index ? { ...item, url: event.target.value } : item)))} type="url" placeholder="https://" aria-label="Link address" className={inputClass} />
            <button type="button" onClick={() => setLinks((current) => current.filter((_, i) => i !== index))} aria-label="Remove link" className="press grid h-10 w-10 place-items-center rounded-full text-quiet hover:bg-inset hover:text-danger"><Trash2 className="h-4 w-4" /></button>
          </li>)}
        </ul>
        {links.length < MAX_WIKI_LINKS && <button type="button" onClick={() => setLinks((current) => [...current, { kind: form.category === 'directions' ? 'map' : 'link', label: '', url: '' }])} className={`${outlineClass} mt-4`}><Plus className="h-4 w-4" /> Add a link</button>}
      </section>

      {isAdmin && <label className={labelClass}><span>Review note to the writer (shown when you send it back)</span>
        <textarea value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} maxLength={500} rows={2} className={inputClass} />
      </label>}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={pending || Boolean(uploading)} onClick={() => save('draft')} className={outlineClass}>Save draft</button>
        {isAdmin || forGuides
          ? <button type="button" disabled={pending || Boolean(uploading)} onClick={() => save('published')} className={primaryClass}>{forGuides ? 'Publish to tour guides' : 'Publish'}</button>
          : <button type="button" disabled={pending || Boolean(uploading)} onClick={() => save('review')} className={primaryClass}>Send for review</button>}
        {isAdmin && entry && status === 'review' && <button type="button" disabled={pending || !reviewNote.trim()} onClick={() => save('draft', reviewNote)} className={outlineClass} title="Write a review note first">Send back to the writer</button>}
        {entry && status === 'published' && <button type="button" disabled={pending || Boolean(uploading)} onClick={() => save('archived')} className={outlineClass}>Archive</button>}
        {entry && <button type="button" disabled={pending || Boolean(uploading)} onClick={remove} className="press inline-flex h-10 items-center gap-2 rounded-full border border-danger px-4 text-sm font-medium text-danger hover:bg-bad disabled:opacity-50"><Trash2 className="h-4 w-4" /> Delete</button>}
        {entry && status === 'published' && <a href={`/wiki/${form.slug || entry.slug}`} className="text-sm font-medium text-leaf hover:underline">View entry</a>}
      </div>
      {!isAdmin && !forGuides && status === 'published' && <p className="text-xs text-quiet">Saving changes to a published entry for everyone sends it back for review, and it is hidden until an administrator publishes it again.</p>}
      {message && <p role="status" className="text-sm text-leaf">{message}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  )
}
