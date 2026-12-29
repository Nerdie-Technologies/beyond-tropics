'use client'

import { startTransition, useActionState, useState, useTransition, type FormEvent } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Modal } from '@/components/modal'
import { DEFAULT_UNIT, formatRate, rateName, SERVICE_LABELS, SERVICES, UNIT_LABELS, UNITS, type GuideRate, type Service } from '@/lib/guide-rates'
import { deleteRate, saveRate, type RateState } from './rate-actions'

const initialState: RateState = {}

export function RateManager({ rates }: { rates: GuideRate[] }) {
  const [editing, setEditing] = useState<GuideRate | 'new' | null>(null)
  const close = () => setEditing(null)
  return (
    <section aria-labelledby="rates-title" className="mt-8 glass-panel">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line-soft px-6 py-4">
        <div>
          <p className="text-xs font-semibold uppercase text-clay">What you charge</p>
          <h2 id="rates-title" className="mt-1 text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Services and rates</h2>
        </div>
        <button type="button" onClick={() => setEditing('new')} className="press inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover"><Plus className="h-4 w-4" /> Add a rate</button>
      </div>
      {rates.length
        ? <ul className="divide-y divide-line-soft">{rates.map((rate) => <RateRow key={rate.id} rate={rate} onEdit={() => setEditing(rate)} />)}</ul>
        : <p className="px-6 py-8 text-center text-sm text-quiet">Add your rates for overland tours, airport transfers, hourly guiding or anything else you offer. Guests see them on your public page.</p>}
      <Modal open={editing !== null} onClose={close} eyebrow="Services and rates" title={editing === 'new' ? 'Add a rate' : 'Edit rate'}>
        <RateForm rate={editing === 'new' || editing === null ? undefined : editing} onSaved={close} />
      </Modal>
    </section>
  )
}

function RateRow({ rate, onEdit }: { rate: GuideRate; onEdit: () => void }) {
  const [error, setError] = useState('')
  const [deleting, startDeleting] = useTransition()
  const name = rateName(rate)

  function remove() {
    if (!window.confirm(`Delete your rate for “${name}”?`)) return
    setError('')
    startDeleting(async () => {
      const result = await deleteRate(rate.id).catch(() => ({ error: 'The rate could not be deleted. Try again.' }))
      if (result.error) setError(result.error)
    })
  }

  return (
    <li className="flex items-center justify-between gap-3 px-6 py-4">
      <div className="min-w-0">
        <p className="text-sm font-medium text-ink">{name}</p>
        {rate.note && <p className="mt-1 text-xs text-quiet">{rate.note}</p>}
        {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <span className="mr-2 text-sm font-semibold text-ink">{formatRate(rate)}</span>
        <button type="button" onClick={onEdit} aria-label={`Edit ${name}`} className="press grid h-9 w-9 place-items-center rounded-full text-soft hover:bg-inset"><Pencil className="h-4 w-4" /></button>
        <button type="button" onClick={remove} disabled={deleting} aria-label={`Delete ${name}`} className="press grid h-9 w-9 place-items-center rounded-full text-danger hover:bg-bad disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>
      </div>
    </li>
  )
}

function RateForm({ rate, onSaved }: { rate?: GuideRate; onSaved: () => void }) {
  const [service, setService] = useState<Service>(rate?.service ?? 'overland')
  const [unit, setUnit] = useState(rate?.unit ?? DEFAULT_UNIT.overland)
  const [state, submit, isPending] = useActionState(async (previous: RateState, formData: FormData) => {
    const result = await saveRate(previous, formData)
    if (result.success) onSaved()
    return result
  }, initialState)

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    startTransition(() => submit(formData))
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 sm:grid-cols-2">
      {rate && <input type="hidden" name="rateId" value={rate.id} />}
      <label className={`${labelClass} sm:col-span-2`}>Service
        <select name="service" value={service} onChange={(event) => { const next = event.target.value as Service; setService(next); setUnit(DEFAULT_UNIT[next]) }} className={inputClass}>
          {SERVICES.map((value) => <option key={value} value={value}>{SERVICE_LABELS[value]}</option>)}
        </select>
      </label>
      {service === 'custom' && <label className={`${labelClass} sm:col-span-2`}>Name of the service<input name="label" required minLength={2} maxLength={80} defaultValue={rate?.label} placeholder="Sunrise photography walk" className={inputClass} /></label>}
      <label className={labelClass}>Rate (RM)<input name="price" type="number" required min="0.01" max="100000" step="0.01" inputMode="decimal" defaultValue={rate?.price_rmy} className={inputClass} /></label>
      <label className={labelClass}>Charged
        <select name="unit" value={unit} onChange={(event) => setUnit(event.target.value as typeof unit)} className={inputClass}>
          {UNITS.map((value) => <option key={value} value={value}>{UNIT_LABELS[value]}</option>)}
        </select>
      </label>
      <label className={`${labelClass} sm:col-span-2`}>Note (optional)<input name="note" maxLength={200} defaultValue={rate?.note} placeholder="Up to 4 guests, fuel included" className={inputClass} /></label>
      {state.error && <p role="alert" className="text-sm text-danger sm:col-span-2">{state.error}</p>}
      <div className="flex justify-end border-t border-line-soft pt-4 sm:col-span-2">
        <button type="submit" disabled={isPending} className="press h-10 rounded-full bg-brand px-5 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50">{isPending ? 'Saving…' : 'Save rate'}</button>
      </div>
    </form>
  )
}

const labelClass = 'block space-y-1.5 text-xs font-medium text-soft'
const inputClass = 'mt-1.5 block w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15'
