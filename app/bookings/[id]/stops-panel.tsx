'use client'

import { useState, type FormEvent } from 'react'
import { BedDouble, Bus, Check, MapPin, MoonStar, Pencil, Plus, Trash2, Utensils } from 'lucide-react'
import { inputClass, labelClass, outlineClass, primaryClass, smallClass, smallPrimaryClass } from '@/components/form-classes'
import { Modal } from '@/components/modal'
import { useRun } from '@/components/use-run'
import { addDays, formatDay } from '@/lib/trip-dates'
import type { StopKind, StopStatus } from '@/lib/trip-types'
import { answerSuggestion, deleteStop, saveStop } from './actions'

type Stop = { id: string; day: number; start_time: string | null; name: string; note: string; kind: StopKind; halal: boolean; status: StopStatus; created_by: string | null }
type Draft = Partial<Stop> & { key: string }

const KINDS: Record<StopKind, { label: string; icon: typeof MapPin }> = {
  place: { label: 'Place', icon: MapPin },
  food: { label: 'Food', icon: Utensils },
  prayer: { label: 'Prayer', icon: MoonStar },
  stay: { label: 'Stay', icon: BedDouble },
  transport: { label: 'Transport', icon: Bus },
}
const clock = (time: string) => {
  const [hour, minute] = time.split(':')
  return `${Number(hour) % 12 || 12}:${minute} ${Number(hour) < 12 ? 'am' : 'pm'}`
}

export function StopsPanel({ bookingId, startDate, days, canPlan, canChange, viewerId, stops, muslimFriendly }: {
  bookingId: string
  startDate: string
  days: number
  /** Hosts and their guides plan; guests suggest. */
  canPlan: boolean
  canChange: boolean
  viewerId: string
  stops: Stop[]
  muslimFriendly: boolean
}) {
  const [draft, setDraft] = useState<Draft | null>(null)
  const [open, setOpen] = useState(false)
  const planned = stops.filter((stop) => stop.status === 'planned')
  const suggested = stops.filter((stop) => stop.status === 'suggested')
  const declined = stops.filter((stop) => stop.status === 'declined' && stop.created_by === viewerId)
  const dayCount = Math.max(days, ...planned.map((stop) => stop.day))

  function edit(next: Partial<Stop>) {
    setDraft({ ...next, key: crypto.randomUUID() })
    setOpen(true)
  }

  return (
    <section id="plan" aria-labelledby="plan-title" className="glass-panel mt-8 scroll-mt-24">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-5 py-4">
        <div>
          <h2 id="plan-title" className="text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Stops</h2>
          <p className="mt-1 text-sm text-quiet">{canPlan ? 'Everyone on this trip sees these.' : 'Planned by your host. You can suggest others.'}</p>
        </div>
        {canChange && (
          <div className="flex flex-wrap gap-2">
            {muslimFriendly && <>
              <button type="button" onClick={() => edit({ kind: 'prayer', name: 'Prayer stop' })} className={outlineClass}><MoonStar className="h-4 w-4" /> Prayer stop</button>
              <button type="button" onClick={() => edit({ kind: 'food', halal: true })} className={outlineClass}><Utensils className="h-4 w-4" /> Halal meal</button>
            </>}
            <button type="button" onClick={() => edit({})} className={primaryClass}><Plus className="h-4 w-4" /> {canPlan ? 'Add a stop' : 'Suggest a stop'}</button>
          </div>
        )}
      </div>

      {planned.length ? Array.from({ length: dayCount }, (_, index) => index + 1).map((day) => {
        const dayStops = planned.filter((stop) => stop.day === day)
        return (
          <div key={day} className="border-b border-line-soft px-5 py-4 last:border-0">
            {dayCount > 1 && <h3 className="mb-2 text-sm font-semibold text-ink">Day {day} <span className="font-normal text-quiet">· {formatDay(addDays(startDate, day - 1))}</span></h3>}
            {dayStops.length ? (
              <ol aria-label={`Stops on day ${day}`} className="space-y-3">
                {dayStops.map((stop) => <StopRow key={stop.id} stop={stop}>{canPlan && canChange && <StopTools bookingId={bookingId} stop={stop} onEdit={() => edit(stop)} />}</StopRow>)}
              </ol>
            ) : <p className="text-sm text-quiet">Nothing planned yet.</p>}
          </div>
        )
      }) : <p className="px-5 py-8 text-center text-sm text-quiet">{canPlan ? 'Add the first stop so your guests know what to expect.' : 'Your host has not added any stops yet.'}</p>}

      {suggested.length > 0 && (
        <div className="border-t border-line-soft px-5 py-4">
          <h3 className="mb-3 text-sm font-semibold text-ink">Suggested by guests</h3>
          <ul aria-label="Suggested stops" className="space-y-3">
            {suggested.map((stop) => (
              <StopRow key={stop.id} stop={stop} showDay={dayCount > 1}>
                {canPlan && canChange ? <SuggestionTools bookingId={bookingId} stop={stop} /> : stop.created_by === viewerId ? <DeleteButton bookingId={bookingId} stop={stop} label="Take back" /> : null}
              </StopRow>
            ))}
          </ul>
        </div>
      )}
      {declined.length > 0 && (
        <p className="border-t border-line-soft px-5 py-3 text-sm text-quiet">Your host could not fit in {declined.map((stop) => stop.name).join(', ')}.</p>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title={draft?.id ? 'Edit stop' : canPlan ? 'Add a stop' : 'Suggest a stop'}>
        {draft && <StopForm key={draft.key} bookingId={bookingId} startDate={startDate} days={dayCount} draft={draft} suggest={!canPlan} onDone={() => setOpen(false)} />}
      </Modal>
    </section>
  )
}

function StopRow({ stop, showDay, children }: { stop: Stop; showDay?: boolean; children?: React.ReactNode }) {
  const { icon: Icon, label } = KINDS[stop.kind]
  return (
    <li className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex min-w-0 flex-1 basis-56 items-start gap-3">
        <span title={label} className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-good text-leaf"><Icon className="h-4 w-4" /><span className="sr-only">{label}</span></span>
        <div className="min-w-0">
          <p className="break-words text-sm font-medium text-ink">{stop.name}{stop.halal && <span className="ml-2 rounded-full bg-good px-2 py-0.5 text-xs font-medium text-leaf">Halal</span>}</p>
          {(showDay || stop.start_time) && <p className="mt-0.5 text-xs text-quiet">{[showDay && `Day ${stop.day}`, stop.start_time && clock(stop.start_time)].filter(Boolean).join(' · ')}</p>}
          {stop.note && <p className="mt-1 whitespace-pre-wrap break-words text-sm text-soft">{stop.note}</p>}
        </div>
      </div>
      {children}
    </li>
  )
}

function DeleteButton({ bookingId, stop, label }: { bookingId: string; stop: Stop; label?: string }) {
  const { run, error, pending } = useRun()
  return (
    <>
      <button type="button" disabled={pending} aria-label={`${label ?? 'Delete'} ${stop.name}`} onClick={() => { if (label || window.confirm(`Delete “${stop.name}”?`)) run(() => deleteStop(bookingId, stop.id)) }} className={smallClass}>{label ?? <Trash2 className="h-3.5 w-3.5" />}</button>
      {error && <p role="alert" className="w-full text-xs text-danger">{error}</p>}
    </>
  )
}

function StopTools({ bookingId, stop, onEdit }: { bookingId: string; stop: Stop; onEdit: () => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={onEdit} aria-label={`Edit ${stop.name}`} className={smallClass}><Pencil className="h-3.5 w-3.5" /></button>
      <DeleteButton bookingId={bookingId} stop={stop} />
    </div>
  )
}

function SuggestionTools({ bookingId, stop }: { bookingId: string; stop: Stop }) {
  const { run, error, pending } = useRun()
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={pending} aria-label={`Add ${stop.name} to the plan`} onClick={() => run(() => answerSuggestion(bookingId, stop.id, true))} className={smallPrimaryClass}><Check className="h-3.5 w-3.5" /> Add</button>
      <button type="button" disabled={pending} aria-label={`Decline ${stop.name}`} onClick={() => run(() => answerSuggestion(bookingId, stop.id, false))} className={smallClass}>Decline</button>
      {error && <p role="alert" className="w-full text-xs text-danger">{error}</p>}
    </div>
  )
}

function StopForm({ bookingId, startDate, days, draft, suggest, onDone }: { bookingId: string; startDate: string; days: number; draft: Draft; suggest: boolean; onDone: () => void }) {
  const { run, error, pending } = useRun()
  const [kind, setKind] = useState<StopKind>(draft.kind ?? 'place')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const text = (name: string) => String(form.get(name) ?? '')
    run(() => saveStop(bookingId, draft.id ?? null, { day: Number(text('day') || 1), time: text('time'), name: text('name'), note: text('note'), kind, halal: form.has('halal') }, suggest), onDone)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <label className={labelClass}><span>Name</span><input name="name" required minLength={2} maxLength={120} defaultValue={draft.name} placeholder={kind === 'food' ? 'Nasi kandar lunch' : 'Chew Jetty'} className={inputClass} /></label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={labelClass}><span>Type</span><select name="kind" value={kind} onChange={(event) => setKind(event.target.value as StopKind)} className={inputClass}>{Object.entries(KINDS).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label className={labelClass}><span>Time (optional)</span><input name="time" type="time" defaultValue={draft.start_time?.slice(0, 5)} className={inputClass} /></label>
        {days > 1 && <label className={labelClass}><span>Day</span><select name="day" defaultValue={draft.day ?? 1} className={inputClass}>{Array.from({ length: days }, (_, index) => <option key={index} value={index + 1}>Day {index + 1} · {formatDay(addDays(startDate, index))}</option>)}</select></label>}
      </div>
      {kind === 'food' && <label className="flex items-center gap-2 text-sm text-body"><input name="halal" type="checkbox" defaultChecked={draft.halal} className="h-4 w-4 accent-leaf-fill" /> The food here is halal</label>}
      <label className={labelClass}><span>Note (optional)</span><textarea name="note" rows={3} maxLength={500} defaultValue={draft.note} placeholder={suggest ? 'Why you would like to go' : 'What to bring, where to meet'} className={inputClass} /></label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end"><button type="submit" disabled={pending} className={primaryClass}>{pending ? 'Saving…' : suggest ? 'Send suggestion' : 'Save stop'}</button></div>
    </form>
  )
}
