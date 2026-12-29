'use client'

import { useRef, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { inputClass, labelClass, smallClass } from '@/components/form-classes'
import type { TrailDay } from '@/lib/trip-types'

const MIN_DAYS = 2
const MAX_DAYS = 14
const emptyDay: TrailDay = { title: '', village: '', homestay: '', guideId: null, activities: '' }

/** The days of a trail. Sent with the form as one JSON field. */
export function TrailDaysField({ initial, guides }: { initial?: TrailDay[]; guides: { id: string; name: string }[] }) {
  const nextKey = useRef(100)
  const [days, setDays] = useState(() => (initial?.length ? initial : [emptyDay, emptyDay]).map((day, key) => ({ key, day })))
  const change = (key: number, part: Partial<TrailDay>) => setDays((current) => current.map((item) => (item.key === key ? { key, day: { ...item.day, ...part } } : item)))

  return (
    <div className="space-y-3 sm:col-span-2">
      <input type="hidden" name="trailDays" value={JSON.stringify(days.map(({ day }) => day))} />
      {days.map(({ key, day }, index) => (
        <fieldset key={key} className="rounded-2xl border border-line p-4">
          <legend className="px-1 text-sm font-medium text-ink">Day {index + 1}</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={`${labelClass} sm:col-span-2`}><span>What the day is about</span><input required minLength={2} maxLength={90} value={day.title} onChange={(event) => change(key, { title: event.target.value })} placeholder="Rice fields and batik" className={inputClass} /></label>
            <label className={labelClass}><span>Village</span><input required minLength={2} maxLength={80} value={day.village} onChange={(event) => change(key, { village: event.target.value })} placeholder="Kampung Mangkuk" className={inputClass} /></label>
            <label className={labelClass}><span>Homestay for the night (optional)</span><input maxLength={90} value={day.homestay} onChange={(event) => change(key, { homestay: event.target.value })} className={inputClass} /></label>
            <label className={`${labelClass} sm:col-span-2`}><span>Local guide (optional)</span>
              <select value={day.guideId ?? ''} onChange={(event) => change(key, { guideId: event.target.value || null })} className={inputClass}>
                <option value="">Not named yet</option>
                {guides.map((guide) => <option key={guide.id} value={guide.id}>{guide.name}</option>)}
                {day.guideId && !guides.some((guide) => guide.id === day.guideId) && <option value={day.guideId}>Guide no longer available</option>}
              </select>
            </label>
            <label className={`${labelClass} sm:col-span-2`}><span>Activities (optional)</span><textarea rows={3} maxLength={500} value={day.activities} onChange={(event) => change(key, { activities: event.target.value })} className={inputClass} /></label>
          </div>
          {days.length > MIN_DAYS && <button type="button" aria-label={`Remove day ${index + 1}`} onClick={() => setDays((current) => current.filter((item) => item.key !== key))} className={`${smallClass} mt-3`}><Trash2 className="h-3.5 w-3.5" /> Remove day</button>}
        </fieldset>
      ))}
      {days.length < MAX_DAYS && <button type="button" onClick={() => { const key = nextKey.current++; setDays((current) => [...current, { key, day: emptyDay }]) }} className={smallClass}><Plus className="h-3.5 w-3.5" /> Add a day</button>}
    </div>
  )
}
