'use client'

import { useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, ImagePlus, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { MAX_TOUR_PHOTOS, TOUR_PHOTOS_BUCKET, tourPhotoFolder, tourPhotoUrl } from '@/lib/tour-photos'
import { MAX_PHOTO_BYTES, PHOTO_ACCEPT, preparePhoto } from '@/lib/uploads'

export type PackagePhoto = { path: string; url: string }

/**
 * Photos for one package, stored in its own folder of the tour-package-photos
 * bucket. The first photo is the cover. The chosen paths go to the server
 * action as JSON in a hidden `photos` field; files that end up unused are
 * deleted when the package is saved.
 */
export function PackagePhotosField({ packageId, initial = [], coverUrl = '' }: { packageId: string; initial?: PackagePhoto[]; coverUrl?: string }) {
  const [photos, setPhotos] = useState(initial)
  const [uploading, setUploading] = useState('')
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  // A cover link pasted before photos could be uploaded keeps working until a photo replaces it.
  const keepsLinkedCover = photos.length === 0 && coverUrl && !coverUrl.includes(`/${TOUR_PHOTOS_BUCKET}/`)

  async function addPhotos(files: FileList | null) {
    if (!files?.length || !packageId) return
    setError('')
    const room = MAX_TOUR_PHOTOS - photos.length
    const chosen = [...files].slice(0, room)
    try {
      const supabase = createClient()
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Sign in again to add photos.')
      const storage = supabase.storage.from(TOUR_PHOTOS_BUCKET)
      for (const [index, file] of chosen.entries()) {
        setUploading(`Adding photo ${index + 1} of ${chosen.length}…`)
        if (file.size > MAX_PHOTO_BYTES * 4) throw new Error(`“${file.name}” is too large. Use a photo under 20 MB.`)
        const blob = await preparePhoto(file, 1800).catch(() => { throw new Error(`“${file.name}” could not be read. Try a JPG or PNG.`) })
        const path = `${tourPhotoFolder(user.id, packageId)}/${crypto.randomUUID()}.jpg`
        const { error: uploadError } = await storage.upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
        if (uploadError) throw new Error(uploadError.message)
        setPhotos((current) => [...current, { path, url: tourPhotoUrl(path) }])
      }
      if (files.length > chosen.length) setError(`A package can have up to ${MAX_TOUR_PHOTOS} photos.`)
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The photo could not be added.')
    } finally {
      setUploading('')
      if (input.current) input.current.value = ''
    }
  }

  function move(index: number, by: number) {
    setPhotos((current) => {
      const next = [...current]
      const [photo] = next.splice(index, 1)
      next.splice(index + by, 0, photo)
      return next
    })
  }

  const iconButton = 'grid h-8 w-8 place-items-center rounded-full bg-forest/85 text-cream hover:bg-forest disabled:opacity-40'

  return (
    <div className="space-y-2 sm:col-span-2">
      <p className="text-xs font-medium text-soft">Photos <span className="font-normal text-faint">(the first one is the cover, up to {MAX_TOUR_PHOTOS})</span></p>
      <input type="hidden" name="photos" value={JSON.stringify(photos.map((photo) => photo.path))} />
      {initial.length > 0 && <input type="hidden" name="hadPhotos" value="1" />}
      {keepsLinkedCover ? <input type="hidden" name="coverImageUrl" value={coverUrl} /> : null}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {photos.map((photo, index) => (
          <div key={photo.path} className="relative aspect-square overflow-hidden rounded-2xl bg-inset">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.url} alt={`Photo ${index + 1}`} className="h-full w-full object-cover" />
            {index === 0 && <span className="absolute left-1.5 top-1.5 rounded-full bg-forest/85 px-2 py-0.5 text-[11px] font-medium text-cream">Cover</span>}
            <button type="button" onClick={() => setPhotos((current) => current.filter((item) => item.path !== photo.path))} aria-label={`Remove photo ${index + 1}`} className={`absolute right-1.5 top-1.5 ${iconButton}`}><X className="h-4 w-4" /></button>
            <div className="absolute bottom-1.5 left-1.5 right-1.5 flex justify-between">
              <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move photo ${index + 1} earlier`} className={iconButton}><ArrowLeft className="h-4 w-4" /></button>
              <button type="button" onClick={() => move(index, 1)} disabled={index === photos.length - 1} aria-label={`Move photo ${index + 1} later`} className={iconButton}><ArrowRight className="h-4 w-4" /></button>
            </div>
          </div>
        ))}
        {photos.length < MAX_TOUR_PHOTOS && (
          <button type="button" onClick={() => input.current?.click()} disabled={Boolean(uploading) || !packageId} className="press grid aspect-square w-full place-items-center rounded-2xl border border-dashed border-line text-sm text-quiet hover:border-leaf hover:text-leaf disabled:opacity-50">
            <span className="flex flex-col items-center gap-1 px-2 text-center"><ImagePlus className="h-5 w-5" />{uploading ? 'Adding…' : 'Add photos'}</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept={PHOTO_ACCEPT} multiple hidden onChange={(event) => addPhotos(event.target.files)} />
      {keepsLinkedCover ? <p className="text-xs text-quiet">This package uses a cover image from a link. Adding a photo replaces it.</p> : null}
      {uploading && <p role="status" className="text-xs text-quiet">{uploading}</p>}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  )
}
