'use client'

import Link from 'next/link'
import { startTransition, useActionState, useRef, useState, useTransition, type FormEvent } from 'react'
import { ArrowRight, Bookmark, Send, Sparkles } from 'lucide-react'
import { tripText, type TripDetails } from '@/lib/saved-trips'
import { datesBetween } from '@/lib/trip-dates'
import type { TripBrief, TripPlan } from '@/lib/trip-planner'
import { createPlan, createTripRequest, saveTrip, type PlanState, type RequestState } from './actions'
import { TripDays } from './trip-days'

export type TripDefaults = { title: string; destination: string; details: string; startDate: string; endDate: string; guests: number; budget: number | null }
type Guide = { id: string; name: string }

/** A plan and what was asked for, as a trip with one entry per date. */
const toTrip = (plan: TripPlan, brief: TripBrief): TripDetails => ({
  title: plan.title.length < 3 ? 'My trip' : plan.title,
  destination: plan.destination.length < 2 ? 'Malaysia' : plan.destination,
  summary: plan.summary.slice(0, 1000),
  startDate: brief.startDate,
  endDate: brief.endDate,
  guests: brief.guests,
  budget: brief.budget,
  days: datesBetween(brief.startDate, brief.endDate).map((date) => {
    const day = plan.days.find((entry) => entry.date === date)
    return {
      heading: day?.heading.slice(0, 160) ?? '',
      activities: (day?.activities ?? []).filter((activity) => activity.text.trim()).slice(0, 20).map((activity) => ({ ...activity, text: activity.text.slice(0, 500) })),
    }
  }),
})

/** Plan a trip with AI, then send it (or a request of your own) to the guides. */
export function TripPlannerForm({ plannerEnabled, canRequest, defaults, guide, today }: { plannerEnabled: boolean; /** Only guests send trip requests. */ canRequest: boolean; defaults: TripDefaults; guide: Guide | null; today: string }) {
  const [planState, submitPlan, isPlanning] = useActionState(createPlan, {} as PlanState)
  const [draft, setDraft] = useState({ version: 0, values: defaults })
  const requestRef = useRef<HTMLElement>(null)
  const { plan, brief } = planState

  function onPlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    startTransition(() => submitPlan(formData))
  }

  function fillRequest(trip: TripDetails) {
    setDraft((current) => ({
      version: current.version + 1,
      values: { title: trip.title, destination: trip.destination, details: tripText(trip), startDate: trip.startDate, endDate: trip.endDate, guests: trip.guests, budget: trip.budget },
    }))
    requestRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <>
      {plannerEnabled && !guide && (
        <section aria-labelledby="planner-title" className="glass-panel p-5 sm:p-6">
          <h2 id="planner-title" className="flex items-center gap-2 text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}><Sparkles className="h-5 w-5 text-clay" /> Describe your trip</h2>
          <p className="mt-1 text-sm text-quiet">AI builds a plan from tours you can book and guides who are free. It can make mistakes, so check details with your host. Leave out personal information.</p>
          <form onSubmit={onPlan} className="mt-5 grid gap-4 sm:grid-cols-4">
            <label className={`${labelClass} sm:col-span-4`}>What would you like to do?
              <textarea name="description" required minLength={10} maxLength={1500} rows={4} placeholder="Three easy days in Penang with my parents. We love food and heritage, need halal options, and one person cannot walk far." className={inputClass} />
            </label>
            <TripFields values={defaults} today={today} />
            {planState.error && <p role="alert" className="text-sm text-danger sm:col-span-4">{planState.error}</p>}
            <div className="flex flex-wrap items-center gap-3 sm:col-span-4">
              <button type="submit" disabled={isPlanning} className="press inline-flex h-11 items-center gap-2 rounded-full bg-brand px-6 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50"><Sparkles className="h-4 w-4" /> {isPlanning ? 'Planning…' : plan ? 'Plan again' : 'Plan my trip'}</button>
              <p role="status" className="text-sm text-quiet">{isPlanning ? 'This can take up to a minute.' : 'Up to 7 days, 5 plans a day.'}</p>
            </div>
          </form>
          {plan && brief && !isPlanning && <PlanView key={`${plan.title}${brief.startDate}${brief.description}`} trip={toTrip(plan, brief)} onUse={canRequest ? fillRequest : undefined} />}
        </section>
      )}

      {canRequest && <section ref={requestRef} id="request" aria-labelledby="request-title" className="glass-panel mt-8 scroll-mt-24 p-5 sm:p-6">
        <h2 id="request-title" className="flex items-center gap-2 text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}><Send className="h-5 w-5 text-clay" /> {guide ? `Ask ${guide.name}` : 'Ask the guides'}</h2>
        <p className="mt-1 text-sm text-quiet">{guide ? 'Only this guide sees your request.' : 'Verified guides and agencies see your request and send you offers.'} Your name stays private until you accept an offer.</p>
        <RequestForm key={draft.version} values={draft.values} guide={guide} today={today} />
      </section>}
    </>
  )
}

function PlanView({ trip, onUse }: { trip: TripDetails; onUse?: (trip: TripDetails) => void }) {
  const [saved, setSaved] = useState<{ id?: string; error?: string }>({})
  const [isSaving, startSaving] = useTransition()
  return (
    <div aria-live="polite" className="mt-6 border-t border-line-soft pt-6">
      <h3 className="text-lg font-semibold text-ink">{trip.title}</h3>
      <p className="mt-1 text-sm text-soft">{trip.summary}</p>
      <TripDays trip={trip} />
      <div className="mt-6 flex flex-wrap items-center gap-3">
        {onUse && <button type="button" onClick={() => onUse(trip)} className="press inline-flex h-11 items-center gap-2 rounded-full bg-coral-fill px-6 text-sm font-medium text-white hover:bg-coral-hover">Get offers for this plan <ArrowRight className="h-4 w-4" /></button>}
        {saved.id
          ? <p role="status" className="text-sm font-medium text-leaf">Saved to My trips. <Link href={`/trips/${saved.id}`} className="underline underline-offset-4">Edit it</Link></p>
          : <button type="button" disabled={isSaving} onClick={() => startSaving(async () => setSaved(await saveTrip(trip, null)))} className="press inline-flex h-11 items-center gap-2 rounded-full border border-line px-6 text-sm font-medium text-ink hover:bg-inset disabled:opacity-50"><Bookmark className="h-4 w-4" /> {isSaving ? 'Saving…' : 'Save this trip'}</button>}
        {saved.error && <p role="alert" className="text-sm text-danger">{saved.error}</p>}
      </div>
    </div>
  )
}

function RequestForm({ values, guide, today }: { values: TripDefaults; guide: Guide | null; today: string }) {
  const [state, submit, isPending] = useActionState(createTripRequest, {} as RequestState)

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    startTransition(() => submit(formData))
  }

  if (state.success) return <p role="status" className="mt-5 rounded-2xl bg-good px-4 py-3 text-sm font-medium text-leaf">{state.success}</p>
  return (
    <form onSubmit={onSubmit} className="mt-5 grid gap-4 sm:grid-cols-4">
      {guide && <input type="hidden" name="guideId" value={guide.id} />}
      <label className={`${labelClass} sm:col-span-2`}>Trip title<input name="title" required minLength={3} maxLength={120} defaultValue={values.title} placeholder="Family weekend in Penang" className={inputClass} /></label>
      <label className={`${labelClass} sm:col-span-2`}>Where to?<input name="destination" required minLength={2} maxLength={120} defaultValue={values.destination} placeholder="George Town, Penang" className={inputClass} /></label>
      <TripFields values={values} today={today} />
      <label className={`${labelClass} sm:col-span-4`}>What would you like?<textarea name="details" rows={values.details ? 10 : 4} maxLength={4000} defaultValue={values.details} placeholder="Interests, pace, language, dietary or mobility needs, pick-up point…" className={inputClass} /></label>
      {state.error && <p role="alert" className="text-sm text-danger sm:col-span-4">{state.error}</p>}
      <div className="sm:col-span-4"><button type="submit" disabled={isPending} className="press h-11 rounded-full bg-brand px-6 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50">{isPending ? 'Sending…' : 'Send request'}</button></div>
    </form>
  )
}

function TripFields({ values, today }: { values: TripDefaults; today: string }) {
  const [start, setStart] = useState(values.startDate)
  return (
    <>
      <label className={labelClass}>From<input name="startDate" type="date" required min={today} value={start} onChange={(event) => setStart(event.target.value)} className={inputClass} /></label>
      <label className={labelClass}>To<input name="endDate" type="date" required min={start || today} defaultValue={values.endDate} className={inputClass} /></label>
      <label className={labelClass}>Guests<input name="guests" type="number" required min="1" max="100" defaultValue={values.guests} className={inputClass} /></label>
      <label className={labelClass}>Total budget (RM)<input name="budget" type="number" min="1" max="1000000" step="0.01" placeholder="Optional" defaultValue={values.budget ?? ''} className={inputClass} /></label>
    </>
  )
}

const labelClass = 'block text-xs font-medium text-soft'
const inputClass = 'mt-1.5 block w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15'
