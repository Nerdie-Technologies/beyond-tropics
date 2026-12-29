'use client'

import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { useRun } from '@/components/use-run'
import { deleteAd, deleteBusiness, saveFeaturedBusiness } from './actions'

const field = 'h-9 rounded-xl border border-line bg-surface px-2 text-sm text-ink focus:border-leaf focus:outline-none'
const button = 'press inline-flex h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-medium disabled:opacity-50'

type Spot = { starts_on: string; ends_on: string | null; position: number; note: string }

/** Features a business from one day to another, or changes the dates of a spot. */
export function FeatureForm({ businessId, name, spot, today }: { businessId: string; name: string; spot: Spot | null; today: string }) {
  const { run, error, pending } = useRun()
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        const form = new FormData(event.currentTarget)
        run(() => saveFeaturedBusiness(businessId, form))
      }}
      className="flex flex-wrap items-end gap-2 text-xs text-quiet"
    >
      <label className="grid gap-1">From<input name="starts_on" type="date" required defaultValue={spot?.starts_on ?? today} aria-label={`First day ${name} is featured`} className={field} /></label>
      <label className="grid gap-1">Until<input name="ends_on" type="date" defaultValue={spot?.ends_on ?? ''} aria-label={`Last day ${name} is featured, empty for no end`} className={field} /></label>
      <label className="grid gap-1">Order<input name="position" type="number" min={0} max={999} defaultValue={spot?.position ?? 0} aria-label={`Order of ${name} among featured businesses`} className={`${field} w-16`} /></label>
      <label className="grid gap-1">Note (only admins see it)<input name="note" maxLength={300} defaultValue={spot?.note ?? ''} placeholder="Deal, contact or invoice" className={`${field} w-48`} /></label>
      <button type="submit" disabled={pending} className={`${button} border-leaf/40 text-leaf hover:bg-good`}>{spot ? 'Save dates' : 'Feature'}</button>
      {error && <p role="alert" className="w-full text-sm text-danger">{error}</p>}
    </form>
  )
}

/** Deletes a business or an advert after the administrator confirms. */
export function DeleteButton({ kind, id, name, after }: { kind: 'business' | 'ad'; id: string; name: string; after?: string }) {
  const router = useRouter()
  const { run, error, pending } = useRun()
  const warning = kind === 'business'
    ? `Delete ${name}? Its photos, its featured spot and any adverts for it are deleted too. This cannot be undone.`
    : `Delete the advert “${name}”? This cannot be undone.`
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (!window.confirm(warning)) return
          run(() => (kind === 'business' ? deleteBusiness(id) : deleteAd(id)), () => {
            if (after) router.push(after)
            else router.refresh()
          })
        }}
        className={`${button} border-danger text-danger hover:bg-bad`}
      >
        <Trash2 className="h-4 w-4" />Delete
      </button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </>
  )
}
