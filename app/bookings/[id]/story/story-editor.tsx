'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ImagePlus, X } from 'lucide-react'
import { inputClass, labelClass, outlineClass, primaryClass } from '@/components/form-classes'
import { ShareButtons } from '@/components/share-buttons'
import { useRun } from '@/components/use-run'
import { createClient } from '@/lib/supabase/client'
import { PHOTO_ACCEPT, preparePhoto } from '@/lib/uploads'
import type { StoryVisibility } from '@/lib/trip-types'
import { deleteStory, saveStory, startStory } from '../actions'

const MAX_PHOTOS = 10
type Photo = { path: string; url: string }
type Initial = { id: string | null; authorName: string; title: string; body: string; photos: Photo[]; showStops: boolean; visibility: StoryVisibility }

const CHOICES: { value: StoryVisibility; label: string; detail: string }[] = [
  { value: 'private', label: 'Only me', detail: 'Nobody else can open it.' },
  { value: 'link', label: 'Anyone with the link', detail: 'Share it in chats and on social media yourself.' },
  { value: 'public', label: 'Public', detail: 'Also shown in Stories and on your host’s page.' },
]

export function StoryEditor({ bookingId, origin, hidden, initial }: { bookingId: string; origin: string; hidden: boolean; initial: Initial }) {
  const router = useRouter()
  const fileInput = useRef<HTMLInputElement>(null)
  const { run, error, setError, pending } = useRun()
  const [storyId, setStoryId] = useState(initial.id)
  const [photos, setPhotos] = useState(initial.photos)
  const [visibility, setVisibility] = useState(initial.visibility)
  const [uploading, setUploading] = useState('')
  const [saved, setSaved] = useState<{ title: string; visibility: StoryVisibility } | null>(initial.id ? { title: initial.title, visibility: initial.visibility } : null)
  const [notice, setNotice] = useState('')

  async function ensureStory() {
    if (storyId) return storyId
    const result = await startStory(bookingId)
    if (!result.id) throw new Error(result.error ?? 'The story could not be started.')
    setStoryId(result.id)
    return result.id
  }

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return
    setError('')
    setNotice('')
    const chosen = [...files].slice(0, MAX_PHOTOS - photos.length)
    try {
      const id = await ensureStory()
      const storage = createClient().storage.from('trip-stories')
      for (const [index, file] of chosen.entries()) {
        setUploading(`Adding photo ${index + 1} of ${chosen.length}…`)
        const blob = await preparePhoto(file).catch(() => { throw new Error(`“${file.name}” could not be read. Try a JPG or PNG.`) })
        const path = `${id}/${crypto.randomUUID()}.jpg`
        const { error: uploadError } = await storage.upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
        if (uploadError) throw new Error(uploadError.message)
        setPhotos((current) => [...current, { path, url: storage.getPublicUrl(path).data.publicUrl }])
      }
      if (files.length > chosen.length) setError(`A story can have ${MAX_PHOTOS} photos.`)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The photo could not be added.')
    } finally {
      setUploading('')
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '')
    setNotice('')
    run(async () => {
      try {
        const id = await ensureStory()
        const result = await saveStory(bookingId, id, { authorName: text('authorName'), title: text('title'), body: text('body'), photos: photos.map((photo) => photo.path), showStops: form.has('showStops'), visibility })
        if (result.error) return result
        // Photos taken out of the story are deleted, not just hidden.
        const gone = initial.photos.filter((photo) => !photos.some((kept) => kept.path === photo.path)).map((photo) => photo.path)
        if (gone.length) await createClient().storage.from('trip-stories').remove(gone)
        return {}
      } catch (problem) {
        return { error: problem instanceof Error ? problem.message : 'The story could not be saved.' }
      }
    }, () => {
      setSaved({ title: text('title'), visibility })
      setNotice('Story saved.')
    })
  }

  return (
    <>
      {hidden && <p role="status" className="mt-6 rounded-2xl bg-warn px-4 py-3 text-sm text-amber">An administrator has hidden this story. Nobody else can open it.</p>}
      <form onSubmit={submit} className="glass-panel mt-6 space-y-5 p-5 sm:p-6">
        <div>
          <p className="text-xs font-medium text-soft">Photos</p>
          <ul className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-5">
            {photos.map((photo, index) => (
              <li key={photo.path} className="relative aspect-square overflow-hidden rounded-2xl bg-inset">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt={`Photo ${index + 1}`} className="h-full w-full object-cover" />
                <button type="button" onClick={() => setPhotos((current) => current.filter((item) => item !== photo))} aria-label={`Remove photo ${index + 1}`} className="absolute right-1.5 top-1.5 grid h-8 w-8 place-items-center rounded-full bg-forest/85 text-cream hover:bg-forest"><X className="h-4 w-4" /></button>
              </li>
            ))}
            {photos.length < MAX_PHOTOS && (
              <li><button type="button" disabled={Boolean(uploading)} onClick={() => fileInput.current?.click()} className="press grid aspect-square w-full place-items-center rounded-2xl border border-dashed border-line text-sm text-quiet hover:border-leaf hover:text-leaf disabled:opacity-50"><span className="grid justify-items-center gap-1"><ImagePlus className="h-5 w-5" /> Add photos</span></button></li>
            )}
          </ul>
          <input ref={fileInput} type="file" accept={PHOTO_ACCEPT} multiple aria-label="Choose photos" className="sr-only" onChange={(event) => void addPhotos(event.target.files)} />
          <p aria-live="polite" className="mt-2 text-xs text-quiet">{uploading || 'Location details are removed from your photos. Only add people who are happy to be shown.'}</p>
        </div>
        <label className={labelClass}><span>Title</span><input name="title" required minLength={3} maxLength={90} defaultValue={initial.title} className={inputClass} /></label>
        <label className={labelClass}><span>Your story</span><textarea name="body" rows={7} maxLength={3000} defaultValue={initial.body} placeholder="What surprised you? What would you do again?" className={inputClass} /></label>
        <label className={labelClass}><span>Name shown on the story</span><input name="authorName" required minLength={2} maxLength={40} defaultValue={initial.authorName} className={inputClass} /></label>
        <label className="flex items-center gap-2 text-sm text-body"><input name="showStops" type="checkbox" defaultChecked={initial.showStops} className="h-4 w-4" /> List the places we stopped at</label>
        <fieldset>
          <legend className="text-xs font-medium text-soft">Who can see it</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {CHOICES.map((choice) => (
              <label key={choice.value} className="cursor-pointer rounded-2xl border border-line p-3 has-checked:border-leaf has-checked:bg-good">
                <span className="flex items-center gap-2 text-sm font-medium text-ink"><input type="radio" name="visibility" value={choice.value} checked={visibility === choice.value} onChange={() => setVisibility(choice.value)} /> {choice.label}</span>
                <span className="mt-1 block text-xs text-soft">{choice.detail}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        {notice && !error && <p role="status" className="text-sm text-leaf">{notice}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" disabled={pending || Boolean(uploading)} className={primaryClass}>{pending ? 'Saving…' : 'Save story'}</button>
          {storyId && <button type="button" disabled={pending} onClick={() => { if (window.confirm('Delete this story and its photos?')) run(() => deleteStory(bookingId, storyId), () => router.push(`/bookings/${bookingId}`)) }} className={outlineClass}>Delete story</button>}
        </div>
      </form>
      {storyId && saved && saved.visibility !== 'private' && !hidden && (
        <section aria-labelledby="share-title" className="glass-panel mt-6 p-5 sm:p-6">
          <h2 id="share-title" className="mb-3 text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Share it</h2>
          <ShareButtons url={`${origin}/stories/${storyId}`} title={saved.title} showOpen />
        </section>
      )}
    </>
  )
}
