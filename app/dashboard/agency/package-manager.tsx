'use client'

import { startTransition, useActionState, useState, type FormEvent, type ReactNode } from 'react'
import { Clock3, MapPin, Pencil, Plus, Trash2, Users } from 'lucide-react'
import { GlassCard } from '@/components/liquid-glass'
import { Modal } from '@/components/modal'
import type { TrailDay } from '@/lib/trip-types'
import { TrailDaysField } from './trail-days-field'
import { PackagePhotosField, type PackagePhoto } from './package-photos-field'
import { createPackage, deletePackage, discardDraftPhotos, setPackageActive, updatePackage, type DashboardActionState } from '../package-actions'

export type PackageItem = {
  id: string
  title: string
  description: string | null
  location: string
  base_price_rmy: number
  duration_hours: number
  max_group_size: number
  itinerary: string[]
  cover_image_url: string | null
  photos: PackagePhoto[]
  is_active: boolean
  kind: 'tour' | 'trail'
  trail_days: TrailDay[]
  muslim_friendly: boolean
  created_at: string
}
type Guide = { id: string; name: string }

const initialActionState: DashboardActionState = {}
const money = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 0 })

/** Sends the form without clearing it, so a mistake does not cost the agency its typing. */
function keepFields(action: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    startTransition(() => action(formData))
  }
}

export function CreatePackageForm({ guides, kind }: { guides: Guide[]; kind: PackageItem['kind'] }) {
  const [created, setCreated] = useState(0)
  // Chosen when the form opens, so photos can go into the new package's own folder before it is saved.
  const [draftId, setDraftId] = useState('')
  const [state, formAction, isPending] = useActionState(async (previous: DashboardActionState, formData: FormData) => {
    const result = await createPackage(previous, formData)
    if (result.success) {
      setCreated((count) => count + 1)
      setDraftId(crypto.randomUUID())
    }
    return result
  }, initialActionState)
  const [open, setOpen] = useState(false)
  const isTrail = kind === 'trail'
  function close() {
    setOpen(false)
    // Photos added to a package that was never created are deleted.
    if (draftId) void discardDraftPhotos(draftId).catch(() => {})
    setDraftId('')
  }
  return (
    <>
      <button type="button" onClick={() => { setDraftId(crypto.randomUUID()); setOpen(true) }} className={`press inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium ${isTrail ? 'border border-line text-ink hover:bg-inset' : 'bg-coral-fill text-white hover:bg-coral-hover'}`}>
        <Plus className="h-4 w-4" /> {isTrail ? 'Add kampung trail' : 'Add package'}
      </button>
      <Modal open={open} onClose={close} eyebrow={isTrail ? 'New kampung trail' : 'New tour package'} title={isTrail ? 'Plan a trip from village to village' : 'Add the details guests compare'}>
        <form onSubmit={keepFields(formAction)} className="space-y-4">
          <input type="hidden" name="packageId" value={draftId} />
          <PackageFields key={`${created}-${draftId}`} prefix={`new-${kind}`} packageId={draftId} kind={kind} guides={guides} />
          <ActionMessage state={state} />
          <div className="flex justify-end gap-2 border-t border-line-soft pt-4">
            <button type="submit" disabled={isPending} className="press inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50">{isPending ? 'Creating…' : isTrail ? 'Create trail' : 'Create package'}</button>
          </div>
        </form>
      </Modal>
    </>
  )
}

export function PackageManagerItem({ pkg, guides }: { pkg: PackageItem; guides: Guide[] }) {
  const [editState, editAction, editPending] = useActionState(updatePackage, initialActionState)
  const [deleteState, deleteAction, deletePending] = useActionState(deletePackage, initialActionState)
  const [editOpen, setEditOpen] = useState(false)
  // Reopening the form starts again from the saved package, photos included.
  const [editKey, setEditKey] = useState(0)
  return (
    <GlassCard className="flex w-full flex-col overflow-hidden">
      <div className="relative aspect-[4/3] m-2 overflow-hidden rounded-[1rem] bg-sand-line/30">
        {pkg.cover_image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pkg.cover_image_url} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full flex-col justify-end p-4 sm:p-6 text-white" style={{ backgroundColor: locationColor(pkg.location) }}>
            <p className="text-xs font-medium uppercase text-white/70">Beyond Tropics</p>
            <p className="mt-1 type-h3">{pkg.location}</p>
          </div>
        )}
        <span className="absolute left-4 top-4 flex items-center gap-2 rounded-full bg-forest/90 px-2 py-1 text-xs font-medium text-cream">
          <span className={`h-1.5 w-1.5 rounded-full ${pkg.is_active ? 'bg-[#4ADE80]' : 'bg-faint'}`} />
          {pkg.is_active ? 'Published' : 'Paused'}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-4 p-4">
        <div>
          <h3 className="type-h3 text-ink">{pkg.title}</h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-quiet">
            <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{pkg.location}</span>
            <span className="inline-flex items-center gap-1"><Clock3 className="h-4 w-4" />{pkg.kind === 'trail' ? `${pkg.trail_days.length}-day trail` : `${pkg.duration_hours}h`}</span>
            <span className="inline-flex items-center gap-1"><Users className="h-4 w-4" />Up to {pkg.max_group_size}</span>
          </p>
        </div>
        {pkg.description && <p className="line-clamp-2 text-sm text-soft">{pkg.description}</p>}
        <p className="mt-auto type-h3 text-coral">
          RM {money.format(pkg.base_price_rmy)} <span className="font-sans text-sm font-normal text-faint" style={{ fontFamily: 'var(--font-work-sans)' }}>per person</span>
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => { setEditKey((key) => key + 1); setEditOpen(true) }} className="inline-flex h-8 items-center gap-2 border border-line bg-surface px-3 text-xs font-medium text-body hover:bg-inset rounded-full press"><Pencil className="h-4 w-4" /> Edit</button>
          <form action={setPackageActive.bind(null, pkg.id, !pkg.is_active)}>
            <button type="submit" className="h-8 border border-line bg-surface px-3 text-xs font-medium text-body hover:bg-inset rounded-full press">{pkg.is_active ? 'Pause listing' : 'Publish listing'}</button>
          </form>
          <form action={deleteAction} onSubmit={(event: FormEvent<HTMLFormElement>) => { if (!window.confirm(`Delete “${pkg.title}”? This cannot be undone.`)) event.preventDefault() }}>
            <input type="hidden" name="packageId" value={pkg.id} />
            <button type="submit" disabled={deletePending} aria-label={`Delete ${pkg.title}`} className="inline-flex h-8 items-center gap-2 border border-danger bg-surface px-3 text-xs font-medium text-danger hover:bg-bad disabled:opacity-50 rounded-full press"><Trash2 className="h-4 w-4" /> Delete</button>
          </form>
        </div>
        <ActionMessage state={deleteState} />
      </div>

      <Modal open={editOpen} onClose={() => setEditOpen(false)} eyebrow={pkg.kind === 'trail' ? 'Edit kampung trail' : 'Edit tour package'} title={pkg.title}>
        <form onSubmit={keepFields(editAction)} className="space-y-4">
          <input type="hidden" name="packageId" value={pkg.id} />
          <PackageFields key={editKey} prefix={`edit-${pkg.id}`} packageId={pkg.id} pkg={pkg} kind={pkg.kind} guides={guides} />
          <ActionMessage state={editState} />
          <div className="flex justify-end gap-2 border-t border-line-soft pt-4">
            <button type="button" onClick={() => setEditOpen(false)} className="h-10 border border-line px-4 text-sm font-medium text-body hover:bg-inset rounded-full press">Close</button>
            <button type="submit" disabled={editPending} className="h-10 bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50 rounded-full press">{editPending ? 'Saving…' : 'Save changes'}</button>
          </div>
        </form>
      </Modal>
    </GlassCard>
  )
}

function PackageFields({ prefix, packageId, pkg, kind, guides }: { prefix: string; packageId: string; pkg?: PackageItem; kind: PackageItem['kind']; guides: Guide[] }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <input type="hidden" name="kind" value={kind} />
      <Field label="Package title" htmlFor={`${prefix}-title`} className="sm:col-span-2"><input id={`${prefix}-title`} name="title" required minLength={3} maxLength={90} defaultValue={pkg?.title} placeholder="Penang food and heritage walk" className={inputClass} /></Field>
      <Field label="Destination" htmlFor={`${prefix}-location`}><input id={`${prefix}-location`} name="location" required maxLength={80} defaultValue={pkg?.location} placeholder="George Town, Penang" className={inputClass} /></Field>
      <Field label="Price per guest (RM)" htmlFor={`${prefix}-price`}><input id={`${prefix}-price`} name="basePrice" type="number" min="0" max="100000" step="1" required defaultValue={pkg?.base_price_rmy} className={inputClass} /></Field>
      {kind === 'tour' && <Field label="Duration (hours)" htmlFor={`${prefix}-duration`}><input id={`${prefix}-duration`} name="durationHours" type="number" min="1" max="72" step="1" required defaultValue={pkg?.duration_hours} className={inputClass} /></Field>}
      <Field label="Maximum group size" htmlFor={`${prefix}-group-size`}><input id={`${prefix}-group-size`} name="maxGroupSize" type="number" min="1" max="100" step="1" required defaultValue={pkg?.max_group_size} className={inputClass} /></Field>
      <PackagePhotosField packageId={packageId} initial={pkg?.photos} coverUrl={pkg?.cover_image_url ?? ''} />
      <Field label="Description" htmlFor={`${prefix}-description`} className="sm:col-span-2"><textarea id={`${prefix}-description`} name="description" rows={3} maxLength={1200} defaultValue={pkg?.description ?? ''} className={inputClass} /></Field>
      <label className="flex items-start gap-2 text-sm text-body sm:col-span-2"><input type="checkbox" name="muslimFriendly" defaultChecked={pkg?.muslim_friendly} className="mt-1 h-4 w-4" /> Muslim-friendly: halal food and time to pray</label>
      {kind === 'trail' ? <TrailDaysField initial={pkg?.trail_days} guides={guides} /> : <Field label="Itinerary stops" htmlFor={`${prefix}-itinerary`} className="sm:col-span-2"><textarea id={`${prefix}-itinerary`} name="itinerary" rows={3} maxLength={1500} defaultValue={pkg?.itinerary.join('\n') ?? ''} placeholder={'Old town walk\nLocal lunch\nSunset viewpoint'} className={inputClass} /></Field>}
    </div>
  )
}

function Field({ label, htmlFor, className = '', children }: { label: string; htmlFor: string; className?: string; children: ReactNode }) {
  return <label htmlFor={htmlFor} className={`block space-y-2 text-xs font-medium text-soft ${className}`}><span>{label}</span>{children}</label>
}

function ActionMessage({ state }: { state: DashboardActionState }) {
  if (!state.error && !state.success) return null
  return <p role={state.error ? 'alert' : 'status'} className={`text-sm ${state.error ? 'text-danger' : 'text-leaf'}`}>{state.error ?? state.success}</p>
}

function locationColor(location: string) {
  const colors: Record<string, string> = {
    Johor: '#5B7A67', Kedah: '#B58A4A', Kelantan: '#A65D52', 'Kuala Lumpur': '#5D6878',
    Malacca: '#C06C47', 'Negeri Sembilan': '#3D7A78', Pahang: '#557A4C', Penang: '#B66B78',
    Perak: '#6D7F9A', Perlis: '#8A7653', Selangor: '#537B8C', Terengganu: '#4C8A80',
  }
  return colors[location] ?? '#5B7A67'
}

const inputClass = 'w-full border border-line bg-surface px-4 py-2 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15 rounded-xl'
