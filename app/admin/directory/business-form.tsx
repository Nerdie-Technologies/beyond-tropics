'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ImagePlus, X } from 'lucide-react'
import { inputClass, labelClass, outlineClass, primaryClass } from '@/components/form-classes'
import { useRun } from '@/components/use-run'
import { BUSINESS_PHOTOS_BUCKET, MALAYSIA_LOCATIONS, MAX_BUSINESS_PHOTOS, PRICE_LEVELS, slugify } from '@/lib/directory'
import type { BusinessFields } from '@/lib/supabase/database.types'
import { createClient } from '@/lib/supabase/client'
import { PHOTO_ACCEPT, preparePhoto } from '@/lib/uploads'
import { saveBusiness } from './actions'

type Photo = { path: string; url: string }
export type BusinessFormInitial = Omit<BusinessFields, 'logo_path' | 'cover_path' | 'photos'> & { logo: Photo | null; cover: Photo | null; photos: Photo[] }

export const EMPTY_BUSINESS: BusinessFormInitial = {
  slug: '', name: '', category_id: null, tagline: '', description: '', location: '', area: '', address: '', phone: '', whatsapp: '',
  email: '', website: '', instagram: '', opening_hours: '', price_level: null, muslim_friendly: false, logo: null, cover: null, photos: [], is_published: false,
}

async function upload(file: File, maxSide: number): Promise<Photo> {
  const blob = await preparePhoto(file, maxSide).catch(() => { throw new Error(`“${file.name}” could not be read. Try a JPG or PNG.`) })
  const storage = createClient().storage.from(BUSINESS_PHOTOS_BUCKET)
  const path = `businesses/${crypto.randomUUID()}.jpg`
  const { error } = await storage.upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw new Error(error.message)
  return { path, url: storage.getPublicUrl(path).data.publicUrl }
}

export function BusinessForm({ id, initial, categories }: { id: string | null; initial: BusinessFormInitial; categories: { id: string; name: string }[] }) {
  const router = useRouter()
  const { run, error, setError, pending } = useRun()
  const [name, setName] = useState(initial.name)
  const [slug, setSlug] = useState(initial.slug)
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.slug))
  const [logo, setLogo] = useState(initial.logo)
  const [cover, setCover] = useState(initial.cover)
  const [photos, setPhotos] = useState(initial.photos)
  const [uploading, setUploading] = useState('')
  const [notice, setNotice] = useState('')
  // Uploaded in this visit; deleted again if the form is never saved with them.
  const fresh = useRef(new Set<string>())
  const galleryInput = useRef<HTMLInputElement>(null)

  async function pickSingle(files: FileList | null, set: (photo: Photo) => void, maxSide: number, label: string) {
    const file = files?.[0]
    if (!file) return
    setError('')
    setUploading(`Adding the ${label}…`)
    try {
      const photo = await upload(file, maxSide)
      fresh.current.add(photo.path)
      set(photo)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The photo could not be added.')
    } finally {
      setUploading('')
    }
  }

  async function addPhotos(files: FileList | null) {
    if (!files?.length) return
    setError('')
    const chosen = [...files].slice(0, MAX_BUSINESS_PHOTOS - photos.length)
    try {
      for (const [index, file] of chosen.entries()) {
        setUploading(`Adding photo ${index + 1} of ${chosen.length}…`)
        const photo = await upload(file, 1800)
        fresh.current.add(photo.path)
        setPhotos((current) => [...current, photo])
      }
      if (files.length > chosen.length) setError(`A business can have ${MAX_BUSINESS_PHOTOS} gallery photos.`)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The photo could not be added.')
    } finally {
      setUploading('')
      if (galleryInput.current) galleryInput.current.value = ''
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (key: string) => String(form.get(key) ?? '')
    const price = Number(text('price_level'))
    setNotice('')
    run(async () => {
      const result = await saveBusiness(id, {
        name: text('name'),
        slug: text('slug'),
        category_id: text('category_id'),
        tagline: text('tagline'),
        description: text('description'),
        location: text('location'),
        area: text('area'),
        address: text('address'),
        phone: text('phone'),
        whatsapp: text('whatsapp'),
        email: text('email'),
        website: text('website'),
        instagram: text('instagram'),
        opening_hours: text('opening_hours'),
        price_level: price >= 1 && price <= 4 ? price : null,
        muslim_friendly: form.has('muslim_friendly'),
        logo_path: logo?.path ?? null,
        cover_path: cover?.path ?? null,
        photos: photos.map((photo) => photo.path),
        is_published: form.has('is_published'),
      })
      if (result.error) return result
      // Photos taken off the listing are deleted, not just hidden.
      const kept = new Set([logo?.path, cover?.path, ...photos.map((photo) => photo.path)])
      const before = [initial.logo, initial.cover, ...initial.photos].flatMap((photo) => photo?.path ?? [])
      const gone = [...before, ...fresh.current].filter((path) => !kept.has(path))
      if (gone.length) await createClient().storage.from(BUSINESS_PHOTOS_BUCKET).remove([...new Set(gone)])
      fresh.current.clear()
      if (!id && result.id) router.replace(`/admin/directory/${result.id}?saved=1`)
      else router.refresh()
      return {}
    }, () => setNotice('Saved.'))
  }

  const thumb = 'relative overflow-hidden rounded-2xl bg-inset'
  const removeButton = 'absolute right-1.5 top-1.5 grid h-8 w-8 place-items-center rounded-full bg-forest/85 text-cream hover:bg-forest'
  const addButton = 'press grid w-full place-items-center rounded-2xl border border-dashed border-line text-sm text-quiet hover:border-leaf hover:text-leaf disabled:opacity-50'

  return (
    <form onSubmit={submit} className="glass-panel mt-6 space-y-6 p-5 sm:p-6">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={labelClass}><span>Business name</span>
          <input name="name" required minLength={2} maxLength={100} value={name} onChange={(event) => { setName(event.target.value); if (!slugTouched) setSlug(slugify(event.target.value)) }} className={inputClass} />
        </label>
        <label className={labelClass}><span>Web address</span>
          <span className="flex items-center gap-1 text-sm text-quiet">/directory/<input name="slug" required maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={(event) => { setSlugTouched(true); setSlug(event.target.value) }} className={inputClass} /></span>
        </label>
        <label className={labelClass}><span>Category</span>
          <select name="category_id" defaultValue={initial.category_id ?? ''} className={inputClass}>
            <option value="">No category</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
        </label>
        <label className={labelClass}><span>Short line under the name</span><input name="tagline" maxLength={140} defaultValue={initial.tagline} placeholder="Nasi kerabu the way Kak Yah's mother made it" className={inputClass} /></label>
      </div>

      <label className={labelClass}><span>About the business</span><textarea name="description" rows={6} maxLength={4000} defaultValue={initial.description} className={inputClass} /></label>

      <fieldset className="grid gap-5 sm:grid-cols-3">
        <legend className="mb-3 text-sm font-medium text-ink">Where</legend>
        <label className={labelClass}><span>State</span>
          <select name="location" required defaultValue={initial.location} className={inputClass}>
            <option value="" disabled>Choose a state</option>
            {MALAYSIA_LOCATIONS.map((location) => <option key={location} value={location}>{location}</option>)}
          </select>
        </label>
        <label className={labelClass}><span>Town or area</span><input name="area" maxLength={80} defaultValue={initial.area} placeholder="George Town" className={inputClass} /></label>
        <label className={`${labelClass} sm:col-span-3`}><span>Address</span><input name="address" maxLength={300} defaultValue={initial.address} className={inputClass} /></label>
        <label className={`${labelClass} sm:col-span-3`}><span>Opening hours</span><textarea name="opening_hours" rows={2} maxLength={300} defaultValue={initial.opening_hours} placeholder="Tue to Sun, 8 am to 3 pm" className={inputClass} /></label>
      </fieldset>

      <fieldset className="grid gap-5 sm:grid-cols-3">
        <legend className="mb-3 text-sm font-medium text-ink">Contact</legend>
        <label className={labelClass}><span>Phone</span><input name="phone" type="tel" maxLength={40} defaultValue={initial.phone} className={inputClass} /></label>
        <label className={labelClass}><span>WhatsApp number</span><input name="whatsapp" type="tel" maxLength={40} defaultValue={initial.whatsapp} placeholder="012 345 6789" className={inputClass} /></label>
        <label className={labelClass}><span>Email</span><input name="email" type="email" maxLength={120} defaultValue={initial.email} className={inputClass} /></label>
        <label className={labelClass}><span>Website</span><input name="website" type="url" maxLength={300} defaultValue={initial.website} placeholder="https://" className={inputClass} /></label>
        <label className={labelClass}><span>Instagram</span><input name="instagram" maxLength={60} defaultValue={initial.instagram} placeholder="@handle" className={inputClass} /></label>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-3">
        <label className={labelClass}><span>Price level</span>
          <select name="price_level" defaultValue={initial.price_level ?? ''} className={inputClass}>
            <option value="">Not shown</option>
            {PRICE_LEVELS.map((level) => <option key={level.value} value={level.value}>{level.label} · {level.detail}</option>)}
          </select>
        </label>
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-body"><input name="muslim_friendly" type="checkbox" defaultChecked={initial.muslim_friendly} className="h-4 w-4" /> Muslim-friendly (halal food, place to pray)</label>
      </div>

      <div className="grid gap-5 sm:grid-cols-[10rem_1fr]">
        <div>
          <p className="text-xs font-medium text-soft">Logo</p>
          <div className="mt-2 w-40">
            {logo ? (
              <div className={`${thumb} aspect-square`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logo.url} alt="Logo" className="h-full w-full object-cover" />
                <button type="button" onClick={() => setLogo(null)} aria-label="Remove logo" className={removeButton}><X className="h-4 w-4" /></button>
              </div>
            ) : (
              <label className={`${addButton} aspect-square cursor-pointer`}><span className="grid justify-items-center gap-1"><ImagePlus className="h-5 w-5" />Add logo</span>
                <input type="file" accept={PHOTO_ACCEPT} className="sr-only" disabled={Boolean(uploading)} onChange={(event) => void pickSingle(event.target.files, setLogo, 600, 'logo')} />
              </label>
            )}
          </div>
        </div>
        <div>
          <p className="text-xs font-medium text-soft">Cover photo</p>
          <div className="mt-2">
            {cover ? (
              <div className={`${thumb} aspect-[2/1]`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cover.url} alt="Cover" className="h-full w-full object-cover" />
                <button type="button" onClick={() => setCover(null)} aria-label="Remove cover photo" className={removeButton}><X className="h-4 w-4" /></button>
              </div>
            ) : (
              <label className={`${addButton} aspect-[2/1] cursor-pointer`}><span className="grid justify-items-center gap-1"><ImagePlus className="h-5 w-5" />Add cover photo</span>
                <input type="file" accept={PHOTO_ACCEPT} className="sr-only" disabled={Boolean(uploading)} onChange={(event) => void pickSingle(event.target.files, setCover, 2000, 'cover photo')} />
              </label>
            )}
          </div>
        </div>
      </div>

      <div>
        <p className="text-xs font-medium text-soft">Gallery</p>
        <ul className="mt-2 grid grid-cols-3 gap-3 sm:grid-cols-6">
          {photos.map((photo, index) => (
            <li key={photo.path} className={`${thumb} aspect-square`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt={`Photo ${index + 1}`} className="h-full w-full object-cover" />
              <button type="button" onClick={() => setPhotos((current) => current.filter((item) => item !== photo))} aria-label={`Remove photo ${index + 1}`} className={removeButton}><X className="h-4 w-4" /></button>
            </li>
          ))}
          {photos.length < MAX_BUSINESS_PHOTOS && (
            <li><button type="button" disabled={Boolean(uploading)} onClick={() => galleryInput.current?.click()} className={`${addButton} aspect-square`}><span className="grid justify-items-center gap-1"><ImagePlus className="h-5 w-5" />Add photos</span></button></li>
          )}
        </ul>
        <input ref={galleryInput} type="file" accept={PHOTO_ACCEPT} multiple aria-label="Choose gallery photos" className="sr-only" onChange={(event) => void addPhotos(event.target.files)} />
        <p aria-live="polite" className="mt-2 text-xs text-quiet">{uploading || 'Photos are resized and their location details removed. Use photos the business is happy to have shown.'}</p>
      </div>

      <label className="flex items-center gap-2 text-sm text-body"><input name="is_published" type="checkbox" defaultChecked={initial.is_published} className="h-4 w-4" /> Published (shown in the directory)</label>

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {notice && <p role="status" className="text-sm text-leaf">{notice}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending || Boolean(uploading)} className={primaryClass}>{pending ? 'Saving…' : id ? 'Save changes' : 'Add business'}</button>
        <button type="button" onClick={() => router.push('/admin/directory')} className={outlineClass}>Back to the list</button>
      </div>
    </form>
  )
}
