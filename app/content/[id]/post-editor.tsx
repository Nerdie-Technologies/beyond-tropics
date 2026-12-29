'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bold, Eye, Heading2, ImagePlus, Italic, Link2, List, ListOrdered, Minus, Pencil, Quote, Star, X } from 'lucide-react'
import { inputClass, labelClass, outlineClass, primaryClass, smallClass } from '@/components/form-classes'
import { ShareButtons } from '@/components/share-buttons'
import { useRun } from '@/components/use-run'
import { CONTENT_KINDS, formatPostDate, KIND_INFO, slugify, STATUS_LABELS, type ContentKind, type ContentStatus } from '@/lib/content/kinds'
import { Markdown, readingMinutes } from '@/lib/content/markdown'
import { CONTENT_BUCKET, contentMediaUrl } from '@/lib/content/media'
import { createClient } from '@/lib/supabase/client'
import { PHOTO_ACCEPT, preparePhoto } from '@/lib/uploads'
import { deletePost, savePost, setPostFeatured, setPostStatus, type ActionResult } from '../actions'

type Fields = {
  kind: ContentKind
  slug: string
  title: string
  excerpt: string
  body: string
  coverPath: string
  coverAlt: string
  location: string
  tags: string[]
  byline: string
  businessName: string
  businessAddress: string
  businessUrl: string
  rating: number | null
}
type Post = Fields & { id: string; status: ContentStatus; publishedAt: string | null; isFeatured: boolean; reviewNote: string }

type Tool = 'heading' | 'bold' | 'italic' | 'link' | 'bullets' | 'numbers' | 'quote' | 'rule'
const TOOLS: { id: Tool; label: string; icon: typeof Bold }[] = [
  { id: 'heading', label: 'Heading', icon: Heading2 },
  { id: 'bold', label: 'Bold', icon: Bold },
  { id: 'italic', label: 'Italic', icon: Italic },
  { id: 'link', label: 'Link', icon: Link2 },
  { id: 'bullets', label: 'Bulleted list', icon: List },
  { id: 'numbers', label: 'Numbered list', icon: ListOrdered },
  { id: 'quote', label: 'Quote', icon: Quote },
  { id: 'rule', label: 'Divider', icon: Minus },
]

const sameFields = (a: Fields, b: Fields) => JSON.stringify(a) === JSON.stringify(b)

/** Now in Malaysian time, as <input type="datetime-local"> wants it. */
function localNow() {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date())
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? '00'
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`
}

export function PostEditor({ post, origin, canPublish, locked, scheduled }: { post: Post; origin: string; canPublish: boolean; locked: boolean; scheduled: boolean }) {
  const router = useRouter()
  const { run, error, setError, pending } = useRun()
  const body = useRef<HTMLTextAreaElement>(null)
  const coverInput = useRef<HTMLInputElement>(null)
  const imageInput = useRef<HTMLInputElement>(null)
  const initial: Fields = {
    kind: post.kind, slug: post.slug, title: post.title, excerpt: post.excerpt, body: post.body, coverPath: post.coverPath, coverAlt: post.coverAlt,
    location: post.location, tags: post.tags, byline: post.byline, businessName: post.businessName, businessAddress: post.businessAddress,
    businessUrl: post.businessUrl, rating: post.rating,
  }
  const [fields, setFields] = useState(initial)
  const [saved, setSaved] = useState(initial)
  const [tagText, setTagText] = useState(post.tags.join(', '))
  const [slugTouched, setSlugTouched] = useState(!post.slug.startsWith('draft-'))
  const [preview, setPreview] = useState(false)
  const [uploading, setUploading] = useState('')
  const [notice, setNotice] = useState('')
  const [publishAt, setPublishAt] = useState('')
  const [note, setNote] = useState('')
  const dirty = !sameFields(fields, saved)
  const live = post.status === 'published'

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const set = <K extends keyof Fields>(key: K, value: Fields[K]) => setFields((current) => ({ ...current, [key]: value }))

  function setTitle(title: string) {
    setFields((current) => ({ ...current, title, slug: slugTouched || live ? current.slug : slugify(title) || current.slug }))
  }

  /** Wraps the selected words, or puts the markup at the cursor. */
  function format(before: string, after = '', placeholder = '') {
    const area = body.current
    if (!area) return
    const { selectionStart: start, selectionEnd: end, value } = area
    const chosen = value.slice(start, end) || placeholder
    const next = value.slice(0, start) + before + chosen + after + value.slice(end)
    set('body', next)
    requestAnimationFrame(() => {
      area.focus()
      area.setSelectionRange(start + before.length, start + before.length + chosen.length)
    })
  }
  function linePrefix(prefix: string) {
    const area = body.current
    if (!area) return
    const lineStart = area.value.lastIndexOf('\n', area.selectionStart - 1) + 1
    set('body', area.value.slice(0, lineStart) + prefix + area.value.slice(lineStart))
    requestAnimationFrame(() => area.focus())
  }
  function insertBlock(text: string) {
    const area = body.current
    const value = fields.body
    const at = area ? area.selectionEnd : value.length
    const before = value.slice(0, at)
    const gap = before && !before.endsWith('\n\n') ? (before.endsWith('\n') ? '\n' : '\n\n') : ''
    set('body', `${before}${gap}${text}\n\n${value.slice(at).replace(/^\n+/, '')}`)
  }

  async function upload(file: File) {
    const blob = await preparePhoto(file).catch(() => { throw new Error(`“${file.name}” could not be read. Try a JPG or PNG.`) })
    const path = `${post.id}/${crypto.randomUUID()}.jpg`
    const { error: uploadError } = await createClient().storage.from(CONTENT_BUCKET).upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
    if (uploadError) throw new Error(uploadError.message)
    return path
  }
  async function addPictures(files: FileList | null, asCover: boolean) {
    if (!files?.length) return
    setError('')
    setNotice('')
    try {
      const chosen = asCover ? [files[0]] : [...files].slice(0, 10)
      for (const [index, file] of chosen.entries()) {
        setUploading(asCover ? 'Adding the cover picture…' : `Adding picture ${index + 1} of ${chosen.length}…`)
        const path = await upload(file)
        if (asCover) set('coverPath', path)
        else insertBlock(`![Describe the picture](${path})`)
      }
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The picture could not be added.')
    } finally {
      setUploading('')
      if (coverInput.current) coverInput.current.value = ''
      if (imageInput.current) imageInput.current.value = ''
    }
  }

  async function saveFields(): Promise<ActionResult> {
    if (!dirty) return {}
    const result = await savePost(post.id, { ...fields, tags: fields.tags })
    if (result.error) return result
    // A cover taken out of the post is deleted, unless the text still shows it.
    if (saved.coverPath && saved.coverPath !== fields.coverPath && !fields.body.includes(saved.coverPath)) {
      await createClient().storage.from(CONTENT_BUCKET).remove([saved.coverPath])
    }
    setSaved(fields)
    return {}
  }

  function save() {
    setNotice('')
    run(saveFields, () => { setNotice('Saved.'); router.refresh() })
  }
  function move(status: ContentStatus, message: string, options: { publishAt?: string; note?: string } = {}) {
    setNotice('')
    run(async () => {
      const result = await saveFields()
      if (result.error) return result
      return setPostStatus(post.id, { status, publishAt: options.publishAt ?? '', note: options.note ?? '' })
    }, () => { setNotice(message); setNote(''); router.refresh() })
  }

  const kindInfo = KIND_INFO[fields.kind]
  const review = fields.kind === 'business_review'
  const words = readingMinutes(fields.body)
  function applyTool(tool: Tool) {
    if (tool === 'heading') linePrefix('## ')
    else if (tool === 'bold') format('**', '**', 'bold words')
    else if (tool === 'italic') format('*', '*', 'words')
    else if (tool === 'link') format('[', '](https://)', 'link text')
    else if (tool === 'bullets') linePrefix('- ')
    else if (tool === 'numbers') linePrefix('1. ')
    else if (tool === 'quote') linePrefix('> ')
    else insertBlock('---')
  }

  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex flex-wrap items-center gap-2 text-sm text-quiet">
          <span className="rounded-full bg-inset px-2.5 py-1 text-xs font-medium text-soft">{scheduled ? 'Scheduled' : STATUS_LABELS[post.status]}</span>
          {post.publishedAt && <span>{scheduled ? 'Goes live' : 'Published'} {formatPostDate(post.publishedAt)}</span>}
          {dirty && <span className="text-amber">Unsaved changes</span>}
        </p>
        <button type="button" onClick={() => setPreview((value) => !value)} className={smallClass}>{preview ? <><Pencil className="h-4 w-4" /> Back to writing</> : <><Eye className="h-4 w-4" /> Preview</>}</button>
      </div>

      {post.reviewNote && post.status === 'draft' && <p role="status" className="mt-4 rounded-2xl bg-warn px-4 py-3 text-sm text-amber"><strong className="font-semibold">Note from the editor:</strong> {post.reviewNote}</p>}
      {locked && <p role="status" className="mt-4 rounded-2xl bg-inset px-4 py-3 text-sm text-soft">{post.status === 'review' || post.status === 'draft' ? 'Only its writer or an editor can change this post.' : 'This post is out of your hands now. An editor can make further changes.'}</p>}

      <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_20rem]">
        <section aria-label="Post" className="glass-panel p-5 sm:p-6">
          {preview ? (
            <article>
              <p className="text-xs font-semibold uppercase tracking-wide text-clay">{kindInfo.label}</p>
              <h1 className="mt-2 text-3xl font-semibold leading-tight text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{fields.title || 'Untitled'}</h1>
              <p className="mt-2 text-sm text-quiet">By {fields.byline} · {words} min read{fields.location && ` · ${fields.location}`}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {fields.coverPath && <img src={contentMediaUrl(fields.coverPath)} alt={fields.coverAlt} className="mt-5 max-h-96 w-full rounded-3xl bg-inset object-cover" />}
              {fields.excerpt && <p className="mt-5 text-lg leading-8 text-soft">{fields.excerpt}</p>}
              <Markdown text={fields.body} className="mt-5" />
            </article>
          ) : (
            <fieldset disabled={locked} className="space-y-4">
              <label className={labelClass}><span>Title</span><input value={fields.title} onChange={(event) => setTitle(event.target.value)} maxLength={120} placeholder="A title readers will click" className={`${inputClass} text-lg font-semibold`} /></label>
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-soft">Text</span>
                  <div role="toolbar" aria-label="Formatting" className="flex flex-wrap gap-1">
                    {TOOLS.map((tool) => <button key={tool.id} type="button" onClick={() => applyTool(tool.id)} title={tool.label} aria-label={tool.label} className="press grid h-8 w-8 place-items-center rounded-lg text-soft hover:bg-inset hover:text-ink"><tool.icon className="h-4 w-4" /></button>)}
                    <button type="button" disabled={Boolean(uploading)} onClick={() => imageInput.current?.click()} title="Picture" aria-label="Add a picture" className="press grid h-8 w-8 place-items-center rounded-lg text-soft hover:bg-inset hover:text-ink disabled:opacity-50"><ImagePlus className="h-4 w-4" /></button>
                  </div>
                </div>
                <textarea ref={body} value={fields.body} onChange={(event) => set('body', event.target.value)} rows={22} maxLength={40000} placeholder={'Write here. Start a line with ## for a heading, - for a list, > for a quote.'} className={`${inputClass} mt-2 font-mono text-[0.9rem] leading-6`} />
                <p className="mt-1 text-xs text-quiet">About {words} min read · {fields.body.length.toLocaleString('en-MY')} of 40,000 characters</p>
                <input ref={imageInput} type="file" accept={PHOTO_ACCEPT} multiple aria-label="Choose pictures for the text" className="sr-only" onChange={(event) => void addPictures(event.target.files, false)} />
              </div>
            </fieldset>
          )}
        </section>

        <aside className="space-y-4">
          <section aria-labelledby="publish-title" className="glass-panel space-y-3 p-5">
            <h2 id="publish-title" className="font-semibold text-ink">{canPublish ? 'Publishing' : 'Review'}</h2>
            {error && <p role="alert" className="text-sm text-danger">{error}</p>}
            {notice && !error && <p role="status" className="text-sm text-leaf">{notice}</p>}
            {uploading && <p aria-live="polite" className="text-sm text-quiet">{uploading}</p>}
            {!locked && <button type="button" disabled={pending || !dirty || Boolean(uploading)} onClick={save} className={`${outlineClass} w-full`}>{pending ? 'Saving…' : live ? 'Save changes (goes live)' : 'Save draft'}</button>}

            {!canPublish && !locked && post.status === 'draft' && <button type="button" disabled={pending || Boolean(uploading)} onClick={() => move('review', 'Sent for review. An editor will look at it.')} className={`${primaryClass} w-full`}>Send for review</button>}
            {!canPublish && !locked && post.status === 'review' && <button type="button" disabled={pending} onClick={() => move('draft', 'Taken back. It is a draft again.')} className={`${outlineClass} w-full`}>Take it back to edit</button>}

            {canPublish && (
              <>
                {!live && (
                  <>
                    <button type="button" disabled={pending || Boolean(uploading)} onClick={() => move('published', 'Published.')} className={`${primaryClass} w-full`}>Publish now</button>
                    <div className="flex items-end gap-2">
                      <label className={`${labelClass} flex-1`}><span>Or publish on</span><input type="datetime-local" value={publishAt} min={localNow()} onChange={(event) => setPublishAt(event.target.value)} className={inputClass} /></label>
                      <button type="button" disabled={pending || !publishAt} onClick={() => move('published', 'Scheduled.', { publishAt })} className={smallClass}>Schedule</button>
                    </div>
                    <p className="text-xs text-quiet">Times are Malaysian time.</p>
                  </>
                )}
                {live && (
                  <>
                    <button type="button" disabled={pending} onClick={() => run(() => setPostFeatured(post.id, !post.isFeatured), () => router.refresh())} className={`${outlineClass} w-full`}>
                      <Star className={`h-4 w-4 ${post.isFeatured ? 'fill-current text-amber' : ''}`} /> {post.isFeatured ? 'Remove from featured' : 'Feature on the articles page'}
                    </button>
                    <button type="button" disabled={pending} onClick={() => { if (window.confirm('Take this post off the site? It goes back to the drafts.')) move('draft', 'Unpublished. It is a draft again.') }} className={`${outlineClass} w-full`}>Unpublish</button>
                  </>
                )}
                {post.status === 'review' && (
                  <div className="space-y-2 border-t border-line pt-3">
                    <label className={labelClass}><span>Note for the writer</span><textarea value={note} onChange={(event) => setNote(event.target.value)} rows={3} maxLength={500} placeholder="What to change before it goes live" className={inputClass} /></label>
                    <button type="button" disabled={pending} onClick={() => move('draft', 'Sent back to the writer.', { note })} className={`${smallClass} w-full justify-center`}>Send back with this note</button>
                  </div>
                )}
                {post.status !== 'archived' && <button type="button" disabled={pending} onClick={() => move('archived', 'Archived. Visitors can no longer open it.')} className={`${smallClass} w-full justify-center`}>Archive</button>}
                {post.status === 'archived' && <button type="button" disabled={pending} onClick={() => move('draft', 'Restored as a draft.')} className={`${smallClass} w-full justify-center`}>Restore as a draft</button>}
              </>
            )}
            {(canPublish || (!locked && post.status === 'draft')) && (
              <button type="button" disabled={pending} onClick={() => { if (window.confirm('Delete this post and its pictures for good?')) run(() => deletePost(post.id), () => router.push('/content')) }} className="text-sm font-medium text-danger hover:underline disabled:opacity-50">Delete post</button>
            )}
          </section>

          <fieldset disabled={locked} className="glass-panel space-y-4 p-5">
            <legend className="sr-only">Details</legend>
            <label className={labelClass}><span>Kind of post</span>
              <select value={fields.kind} onChange={(event) => set('kind', event.target.value as ContentKind)} className={inputClass}>
                {CONTENT_KINDS.map((kind) => <option key={kind} value={kind}>{KIND_INFO[kind].label}</option>)}
              </select>
            </label>
            <label className={labelClass}><span>Web address</span>
              <span className="flex items-center gap-1 text-sm text-quiet">/articles/<input value={fields.slug} onChange={(event) => { setSlugTouched(true); set('slug', event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-')) }} onBlur={() => set('slug', slugify(fields.slug) || fields.slug)} maxLength={80} className={inputClass} /></span>
              {live && fields.slug !== saved.slug && <span className="block text-amber">Links already shared will stop working.</span>}
            </label>
            <label className={labelClass}><span>Summary</span><textarea value={fields.excerpt} onChange={(event) => set('excerpt', event.target.value)} rows={3} maxLength={300} placeholder="One or two sentences for cards and search results" className={inputClass} /></label>

            <div>
              <p className="text-xs font-medium text-soft">Cover picture</p>
              {fields.coverPath ? (
                <div className="relative mt-2 overflow-hidden rounded-2xl bg-inset">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={contentMediaUrl(fields.coverPath)} alt="" className="aspect-[16/9] w-full object-cover" />
                  <button type="button" onClick={() => set('coverPath', '')} aria-label="Remove the cover picture" className="absolute right-1.5 top-1.5 grid h-8 w-8 place-items-center rounded-full bg-forest/85 text-cream hover:bg-forest"><X className="h-4 w-4" /></button>
                </div>
              ) : (
                <button type="button" disabled={Boolean(uploading)} onClick={() => coverInput.current?.click()} className="press mt-2 grid aspect-[16/9] w-full place-items-center rounded-2xl border border-dashed border-line text-sm text-quiet hover:border-leaf hover:text-leaf disabled:opacity-50"><span className="grid justify-items-center gap-1"><ImagePlus className="h-5 w-5" /> Add a cover</span></button>
              )}
              <input ref={coverInput} type="file" accept={PHOTO_ACCEPT} aria-label="Choose a cover picture" className="sr-only" onChange={(event) => void addPictures(event.target.files, true)} />
              {fields.coverPath && <label className={`${labelClass} mt-2`}><span>Describe the picture</span><input value={fields.coverAlt} onChange={(event) => set('coverAlt', event.target.value)} maxLength={200} placeholder="For people who cannot see it" className={inputClass} /></label>}
            </div>

            <label className={labelClass}><span>Place</span><input value={fields.location} onChange={(event) => set('location', event.target.value)} maxLength={80} placeholder="Such as George Town, Penang" className={inputClass} /></label>
            <label className={labelClass}><span>Tags</span><input value={tagText} onChange={(event) => { setTagText(event.target.value); set('tags', event.target.value.split(',').map((tag) => tag.trim().toLowerCase()).filter(Boolean).slice(0, 10)) }} placeholder="food, penang, halal" className={inputClass} /><span className="block font-normal text-quiet">Separate tags with commas.</span></label>
            <label className={labelClass}><span>Writer shown on the post</span><input value={fields.byline} onChange={(event) => set('byline', event.target.value)} maxLength={60} className={inputClass} /></label>
          </fieldset>

          {review && (
            <fieldset disabled={locked} className="glass-panel space-y-4 p-5">
              <legend className="px-1 font-semibold text-ink">The business</legend>
              <label className={labelClass}><span>Name</span><input value={fields.businessName} onChange={(event) => set('businessName', event.target.value)} maxLength={120} className={inputClass} /></label>
              <label className={labelClass}><span>Address</span><input value={fields.businessAddress} onChange={(event) => set('businessAddress', event.target.value)} maxLength={200} className={inputClass} /></label>
              <label className={labelClass}><span>Website or social page</span><input type="url" value={fields.businessUrl} onChange={(event) => set('businessUrl', event.target.value.trim())} maxLength={300} placeholder="https://" className={inputClass} /></label>
              <label className={labelClass}><span>Rating</span>
                <select value={fields.rating ?? ''} onChange={(event) => set('rating', event.target.value ? Number(event.target.value) : null)} className={inputClass}>
                  <option value="">Not rated yet</option>
                  {[5, 4, 3, 2, 1].map((stars) => <option key={stars} value={stars}>{stars} out of 5</option>)}
                </select>
              </label>
            </fieldset>
          )}

          {live && !scheduled && !dirty && (
            <section aria-labelledby="share-title" className="glass-panel p-5">
              <h2 id="share-title" className="mb-3 font-semibold text-ink">Share it</h2>
              <ShareButtons url={`${origin}/articles/${saved.slug}`} title={saved.title} showOpen />
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}
