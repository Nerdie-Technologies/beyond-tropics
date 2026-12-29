'use client'

import { useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays } from 'lucide-react'
import { monthGrid, WEEKDAYS } from '@/lib/month-grid'

export type CalendarEntry = { id: string; start: string; end: string; title: string; detail: string; kind: 'booking' | 'guide' }

const monthName = new Intl.DateTimeFormat('en-MY', { month: 'long', year: 'numeric' })
const fullDate = new Intl.DateTimeFormat('en-MY', { dateStyle: 'full' })
const arrowClass = 'press grid h-9 w-9 place-items-center rounded-full border border-line text-ink hover:bg-inset disabled:opacity-30'

/** Guest bookings and guide jobs by day. Pick a day to see what is on. */
export function AgencyCalendar({ entries, today }: { entries: CalendarEntry[]; today: string }) {
  const [year, monthNumber] = today.split('-').map(Number)
  const [month, setMonth] = useState(new Date(year, monthNumber - 1, 1))
  const [selected, setSelected] = useState(today)
  const entriesOn = (day: string) => entries.filter((entry) => entry.start <= day && entry.end >= day)
  const selectedEntries = entriesOn(selected)
  const move = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1))

  return (
    <section aria-labelledby="agency-calendar-title" className="glass-panel">
      <div className="border-b border-line-soft px-5 py-4">
        <div className="flex items-center gap-2"><CalendarDays className="h-4 w-4 text-clay" /><h2 id="agency-calendar-title" className="font-semibold text-ink">Schedule</h2></div>
        <p className="mt-1 text-sm text-body">Your guest bookings and guide jobs. Select a day for details.</p>
      </div>
      <div className="grid gap-6 p-4 lg:grid-cols-[1.6fr_1fr]">
        <div>
          <div className="mb-4 flex items-center justify-between">
            <button type="button" aria-label="Previous month" disabled={month.getFullYear() === year && month.getMonth() === monthNumber - 1} onClick={() => move(-1)} className={arrowClass}><ArrowLeft className="h-4 w-4" /></button>
            <h3 className="font-medium text-ink">{monthName.format(month)}</h3>
            <button type="button" aria-label="Next month" onClick={() => move(1)} className={arrowClass}><ArrowRight className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((day) => <span key={day} className="py-1 text-xs font-medium text-faint">{day}</span>)}
            {monthGrid(month).map(({ key, date, inMonth }) => {
              const dayEntries = inMonth ? entriesOn(key) : []
              return (
                <button
                  key={key}
                  type="button"
                  disabled={!inMonth}
                  aria-pressed={selected === key}
                  aria-label={`${fullDate.format(date)}, ${dayEntries.length ? `${dayEntries.length} scheduled` : 'nothing scheduled'}`}
                  onClick={() => setSelected(key)}
                  className={`relative h-10 rounded-xl text-sm sm:h-14 ${inMonth ? '' : 'invisible'} ${selected === key ? 'bg-brand font-semibold text-white' : dayEntries.length ? 'bg-good font-semibold text-ink' : 'bg-inset text-body hover:bg-good'} ${key < today ? 'opacity-50' : ''}`}
                >
                  {date.getDate()}
                  <span aria-hidden="true" className="absolute inset-x-0 bottom-1 flex justify-center gap-1">
                    {dayEntries.some((entry) => entry.kind === 'booking') && <span className="h-1.5 w-1.5 rounded-full bg-coral" />}
                    {dayEntries.some((entry) => entry.kind === 'guide') && <span className="h-1.5 w-1.5 rounded-full bg-leaf" />}
                  </span>
                </button>
              )
            })}
          </div>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-soft">
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-coral" />Guest booking</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-leaf" />Guide job</span>
          </div>
        </div>
        <div aria-live="polite">
          <h3 className="text-sm font-medium text-ink">{fullDate.format(new Date(`${selected}T12:00:00`))}</h3>
          {selectedEntries.length ? (
            <ul className="mt-3 divide-y divide-line-soft">
              {selectedEntries.map((entry) => <li key={entry.id} className="py-3"><p className="text-sm font-medium text-ink">{entry.title}</p><p className="mt-1 text-xs text-quiet">{entry.detail}</p></li>)}
            </ul>
          ) : <p className="mt-3 text-sm text-quiet">Nothing scheduled.</p>}
        </div>
      </div>
    </section>
  )
}
