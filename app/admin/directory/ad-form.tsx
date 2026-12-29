'use client'

import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ImagePlus, X } from 'lucide-react'
import { inputClass, labelClass, outlineClass, primaryClass } from '@/components/form-classes'
import { useRun } from '@/components/use-run'
import { AD_PLACEMENTS, BUSINESS_PHOTOS_BUCKET } from '@/lib/directory'
import type { DirectoryAdFields } from '@/lib/supabase/database.types'
import { createClient } from '@/lib/supabase/client'
import { PHOTO_ACCEPT, preparePhoto } from '@/lib/uploads'
import { saveAd } from './actions'

type Photo = { path: string; url: string }
export type AdFormInitial = Omit<DirectoryAdFields, 'image_path'> & { image: Photo | null }

export function emptyAd(today: string): AdFormInitial {
  return { placement: 'directory_banner', title: '', body: '', cta_label: 'Learn more', business_id: null, link_url: '', image: null, starts_on: today, ends_on: null, is_active: true, position: 0, advertiser: '', note: '' }
}

export function AdForm({ id, initial, businesses }: { id: string | null; initial: AdFormInitial; businesses: { id: string; name: string }[] }) {
  const router = useRouter()
  const { run, error, setError, pending } = useRun()
  const [image, setImage] = useState(initial.image)
  const [target, setTarget] = useState<'business' | 'link'>(initial.business_id || !initial.link_url ? (businesses.length ? 'business' : 'link') : 'link')
  const [uploading, setUploading] = useState(false)
  const [uploaded, setUploaded] = useState<string[]>([])
  const [notice, setNotice] = useState('')

  async function pick(files: FileList | null) {
    const file = files?.[0]
    if (!file) return
    setError('')
    setUploading(true)
    try {
      const blob = await preparePhoto(file, 1800).catch(() => { throw new Error(`“${file.name}” could not be read. Try a JPG or PNG.`) })
      const storage = createClient().storage.from(BUSINESS_PHOTOS_BUCKET)
      const path = `ads/${crypto.randomUUID()}.jpg`
      const { error: uploadError } = await storage.upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
      if (uploadError) throw new Error(uploadError.message)
      setUploaded((current) => [...current, path])
      setImage({ path, url: storage.getPublicUrl(path).data.publicUrl })
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The image could not be added.')
    } finally {
      setUploading(false)
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (key: string) => String(form.get(key) ?? '')
    setNotice('')
    run(async () => {
      const result = await saveAd(id, {
        placement: text('placement') as DirectoryAdFields['placement'],
        title: text('title'),
        body: text('body'),
        cta_label: text('cta_label'),
        business_id: target === 'business' ? text('business_id') : '',
        link_url: target === 'link' ? text('link_url') : '',
        image_path: image?.path ?? null,
        starts_on: text('starts_on'),
        ends_on: text('ends_on'),
        is_active: form.has('is_active'),
        position: Math.max(0, Math.trunc(Number(text('position'))) || 0),
        advertiser: text('advertiser'),
        note: text('note'),
      })
      if (result.error) return result
      const gone = [initial.image?.path, ...uploaded].filter((path): path is string => Boolean(path) && path !== image?.path)
      if (gone.length) await createClient().storage.from(BUSINESS_PHOTOS_BUCKET).remove([...new Set(gone)])
      setUploaded([])
      if (!id && result.id) router.replace(`/admin/directory/ads/${result.id}?saved=1`)
      else router.refresh()
      return {}
    }, () => setNotice('Saved.'))
  }

  return (
    <form onSubmit={submit} className="glass-panel mt-6 space-y-6 p-5 sm:p-6">
      <fieldset>
        <legend className="text-xs font-medium text-soft">Where it shows</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {AD_PLACEMENTS.map((placement) => (
            <label key={placement.value} className="cursor-pointer rounded-2xl border border-line p-3 has-checked:border-leaf has-checked:bg-good">
              <span className="flex items-center gap-2 text-sm font-medium text-ink"><input type="radio" name="placement" value={placement.value} defaultChecked={initial.placement === placement.value} required />{placement.label}</span>
              <span className="mt-1 block text-xs text-quiet">{placement.detail}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className={labelClass}><span>Title</span><input name="title" required minLength={2} maxLength={80} defaultValue={initial.title} className={inputClass} /></label>
        <label className={labelClass}><span>Button text</span><input name="cta_label" required minLength={2} maxLength={30} defaultValue={initial.cta_label} className={inputClass} /></label>
      </div>
      <label className={labelClass}><span>Text</span><textarea name="body" rows={2} maxLength={200} defaultValue={initial.body} className={inputClass} /></label>

      <fieldset className="space-y-3">
        <legend className="text-xs font-medium text-soft">Where the button goes</legend>
        <div className="flex flex-wrap gap-4 text-sm text-body">
          <label className="flex items-center gap-2"><input type="radio" checked={target === 'business'} onChange={() => setTarget('business')} disabled={!businesses.length} />A business in the directory</label>
          <label className="flex items-center gap-2"><input type="radio" checked={target === 'link'} onChange={() => setTarget('link')} />Another website</label>
        </div>
        {target === 'business' ? (
          <select name="business_id" required defaultValue={initial.business_id ?? ''} aria-label="Business" className={inputClass}>
            <option value="" disabled>Choose a published business</option>
            {businesses.map((business) => <option key={business.id} value={business.id}>{business.name}</option>)}
          </select>
        ) : (
          <input name="link_url" type="url" required pattern="https://.*" maxLength={500} defaultValue={initial.link_url} placeholder="https://" aria-label="Website address" className={inputClass} />
        )}
      </fieldset>

      <div>
        <p className="text-xs font-medium text-soft">Image (optional)</p>
        <div className="mt-2 max-w-md">
          {image ? (
            <div className="relative aspect-[2/1] overflow-hidden rounded-2xl bg-inset">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.url} alt="Advert image" className="h-full w-full object-cover" />
              <button type="button" onClick={() => setImage(null)} aria-label="Remove image" className="absolute right-1.5 top-1.5 grid h-8 w-8 place-items-center rounded-full bg-forest/85 text-cream hover:bg-forest"><X className="h-4 w-4" /></button>
            </div>
          ) : (
            <label className="press grid aspect-[2/1] w-full cursor-pointer place-items-center rounded-2xl border border-dashed border-line text-sm text-quiet hover:border-leaf hover:text-leaf">
              <span className="grid justify-items-center gap-1"><ImagePlus className="h-5 w-5" />{uploading ? 'Adding the image…' : 'Add image'}</span>
              <input type="file" accept={PHOTO_ACCEPT} className="sr-only" disabled={uploading} onChange={(event) => void pick(event.target.files)} />
            </label>
          )}
        </div>
      </div>

      <div className="grid gap-5 sm:grid-cols-3">
        <label className={labelClass}><span>First day</span><input name="starts_on" type="date" required defaultValue={initial.starts_on} className={inputClass} /></label>
        <label className={labelClass}><span>Last day (empty for no end)</span><input name="ends_on" type="date" defaultValue={initial.ends_on ?? ''} className={inputClass} /></label>
        <label className={labelClass}><span>Order (lowest first)</span><input name="position" type="number" min={0} max={999} defaultValue={initial.position} className={inputClass} /></label>
      </div>

      <fieldset className="grid gap-5 sm:grid-cols-2">
        <legend className="mb-3 text-sm font-medium text-ink">Only administrators see these</legend>
        <label className={labelClass}><span>Advertiser</span><input name="advertiser" maxLength={120} defaultValue={initial.advertiser} className={inputClass} /></label>
        <label className={labelClass}><span>Note</span><input name="note" maxLength={300} defaultValue={initial.note} placeholder="Deal, contact or invoice" className={inputClass} /></label>
      </fieldset>

      <label className="flex items-center gap-2 text-sm text-body"><input name="is_active" type="checkbox" defaultChecked={initial.is_active} className="h-4 w-4" /> Running (untick to pause)</label>

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      {notice && <p role="status" className="text-sm text-leaf">{notice}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={pending || uploading} className={primaryClass}>{pending ? 'Saving…' : id ? 'Save changes' : 'Add advert'}</button>
        <button type="button" onClick={() => router.push('/admin/directory?tab=ads')} className={outlineClass}>Back to adverts</button>
      </div>
    </form>
  )
}
