'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition, type FormEvent } from 'react'
import { Plus, X } from 'lucide-react'
import type { PlanActivity, SavedDay, TripDetails } from '@/lib/saved-trips'
import { addDays, datesBetween, formatDay } from '@/lib/trip-dates'
import { saveTrip } from '../actions'

const MAX_DAYS = 31
const emptyDay = (): SavedDay => ({ heading: '', activities: [] })

/** Days in the range, or null while the dates do not make a valid trip. */
function dayCount(start: string, end: string) {
  if (!start || !end || end < start || end > addDays(start, MAX_DAYS - 1)) return null
  return datesBetween(start, end).length
}

export function TripEditor({ trip: initial, id }: { trip: TripDetails; id: string | null }) {
  const router = useRouter()
  const [trip, setTrip] = useState(initial)
  const [guests, setGuests] = useState(String(initial.guests))
  const [budget, setBudget] = useState(initial.budget === null ? '' : String(initial.budget))
  const [error, setError] = useState('')
  const [isSaving, startSaving] = useTransition()

  const set = (changes: Partial<TripDetails>) => setTrip((current) => ({ ...current, ...changes }))
  const setDay = (index: number, changes: Partial<SavedDay>) => set({ days: trip.days.map((day, position) => position === index ? { ...day, ...changes } : day) })
  const setActivity = (dayIndex: number, index: number, changes: Partial<PlanActivity>) =>
    setDay(dayIndex, { activities: trip.days[dayIndex].activities.map((activity, position) => position === index ? { ...activity, ...changes } : activity) })

  // Longer trips gain empty days. Days beyond a shorter trip are kept until
  // saving, so a slip while changing the dates loses nothing.
  function setDates(startDate: string, endDate: string) {
    const count = dayCount(startDate, endDate) ?? 0
    set({ startDate, endDate, days: [...trip.days, ...Array.from({ length: Math.max(0, count - trip.days.length) }, emptyDay)] })
  }

  const count = dayCount(trip.startDate, trip.endDate)
  const visibleDays = trip.days.slice(0, count ?? 0)
  const dropped = count === null ? 0 : trip.days.slice(count).filter((day) => day.heading || day.activities.length).length

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    startSaving(async () => {
      const result = await saveTrip({ ...trip, days: visibleDays, guests: Number(guests), budget: budget ? Number(budget) : null }, id)
      if (result.error) return setError(result.error)
      // This page is kept in the background, so clear it for the next new trip.
      if (!id) {
        setTrip(initial)
        setGuests(String(initial.guests))
        setBudget('')
      }
      router.push('/trips#my-trips')
    })
  }

  return (
    <form onSubmit={onSubmit} className="grid items-start gap-6 lg:grid-cols-2 2xl:grid-cols-3">
      <section aria-label="Trip details" className="glass-panel col-span-full grid gap-4 p-4 sm:grid-cols-4 sm:p-6">
        <label className={`${labelClass} sm:col-span-2`}>Trip title<input name="title" required minLength={3} maxLength={120} value={trip.title} onChange={(event) => set({ title: event.target.value })} className={inputClass} /></label>
        <label className={`${labelClass} sm:col-span-2`}>Where to?<input name="destination" required minLength={2} maxLength={120} value={trip.destination} onChange={(event) => set({ destination: event.target.value })} className={inputClass} /></label>
        <label className={labelClass}>From<input name="startDate" type="date" required value={trip.startDate} onChange={(event) => setDates(event.target.value, trip.endDate)} className={inputClass} /></label>
        <label className={labelClass}>To<input name="endDate" type="date" required min={trip.startDate} value={trip.endDate} onChange={(event) => setDates(trip.startDate, event.target.value)} className={inputClass} /></label>
        <label className={labelClass}>Guests<input name="guests" type="number" required min="1" max="100" value={guests} onChange={(event) => setGuests(event.target.value)} className={inputClass} /></label>
        <label className={labelClass}>Total budget (RM)<input name="budget" type="number" min="1" max="1000000" step="0.01" placeholder="Optional" value={budget} onChange={(event) => setBudget(event.target.value)} className={inputClass} /></label>
        <label className={`${labelClass} sm:col-span-4`}>Summary<textarea name="summary" rows={2} maxLength={1000} value={trip.summary} onChange={(event) => set({ summary: event.target.value })} placeholder="Optional" className={inputClass} /></label>
      </section>

      {count === null && <p role="status" className="col-span-full text-sm text-danger">Choose an end date on or after the start, up to {MAX_DAYS} days in all.</p>}
      {visibleDays.map((day, dayIndex) => {
        const date = formatDay(addDays(trip.startDate, dayIndex))
        return (
          <section key={dayIndex} aria-label={date} className="glass-panel p-4 sm:p-6">
            <h2 className="type-eyebrow text-clay">{date}</h2>
            <label className={`${labelClass} mt-4`}>Heading<input maxLength={160} value={day.heading} onChange={(event) => setDay(dayIndex, { heading: event.target.value })} placeholder="Food and heritage" className={inputClass} /></label>
            <ul className="mt-4 space-y-4">
              {day.activities.map((activity, index) => (
                <li key={index} className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <textarea aria-label={`${date}, activity ${index + 1}`} required rows={2} maxLength={500} value={activity.text} onChange={(event) => setActivity(dayIndex, index, { text: event.target.value })} className={inputClass} />
                    {activity.suggestion && (
                      <span className="mt-2 inline-flex items-center gap-2 rounded-full bg-good px-4 py-1 text-xs font-medium text-leaf">
                        {activity.suggestion.kind === 'tour' ? 'Tour' : 'Guide'}: {activity.suggestion.label}
                        <button type="button" aria-label={`Remove ${activity.suggestion.label}`} onClick={() => setActivity(dayIndex, index, { suggestion: null })} className="-mr-1 rounded-full p-0.5 hover:bg-inset"><X className="h-3 w-3" /></button>
                      </span>
                    )}
                  </div>
                  <button type="button" aria-label={`Remove activity ${index + 1} on ${date}`} onClick={() => setDay(dayIndex, { activities: day.activities.filter((_, position) => position !== index) })} className="press mt-2 grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line text-quiet hover:bg-inset"><X className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
            {day.activities.length < 20 && <button type="button" onClick={() => setDay(dayIndex, { activities: [...day.activities, { text: '', suggestion: null }] })} className="press mt-4 inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-xs font-medium text-ink hover:bg-inset"><Plus className="h-4 w-4" /> Add activity</button>}
          </section>
        )
      })}

      {dropped > 0 && <p role="status" className="col-span-full text-sm text-amber">Saving will remove the plans for {dropped} {dropped === 1 ? 'day' : 'days'} after your new end date.</p>}
      {error && <p role="alert" className="col-span-full text-sm text-danger">{error}</p>}
      <button type="submit" disabled={isSaving || count === null} className="press col-span-full h-12 justify-self-start rounded-full bg-brand px-6 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50">{isSaving ? 'Saving…' : 'Save trip'}</button>
    </form>
  )
}

const labelClass = 'block text-xs font-medium text-soft'
const inputClass = 'mt-2 block w-full rounded-xl border border-line bg-surface px-4 py-2 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15'
