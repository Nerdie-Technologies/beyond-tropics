'use client'

import { useState } from 'react'
import { inputClass } from '@/components/form-classes'
import { prayerTimes, STATE_NAMES } from '@/lib/prayer-times'
import { addDays, formatDay } from '@/lib/trip-dates'

/** Prayer times on the trip's days, for guests who want a Muslim-friendly trip. */
export function PrayerPanel({ forHost, startDate, days, initialState, location }: { forHost: boolean; startDate: string; days: number; initialState: string | null; location: string }) {
  const [state, setState] = useState(initialState ?? STATE_NAMES[0])
  const [day, setDay] = useState(0)
  const nearby = (what: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${what} near ${location || state}, Malaysia`)}`

  return (
    <section aria-labelledby="prayer-title" className="glass-panel mt-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft px-5 py-4">
        <div>
          <h2 id="prayer-title" className="text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Muslim-friendly trip</h2>
          <p className="mt-1 text-sm text-quiet">{forHost ? 'A guest asked for halal food and time to pray.' : 'Your host can see that you want halal food and time to pray.'}</p>
        </div>
        <div className="flex gap-2">
          {days > 1 && <select aria-label="Day" value={day} onChange={(event) => setDay(Number(event.target.value))} className={inputClass}>{Array.from({ length: days }, (_, index) => <option key={index} value={index}>{formatDay(addDays(startDate, index))}</option>)}</select>}
          <select aria-label="State" value={state} onChange={(event) => setState(event.target.value)} className={inputClass}>{STATE_NAMES.map((name) => <option key={name}>{name}</option>)}</select>
        </div>
      </div>
      <dl className="grid grid-cols-3 gap-x-3 gap-y-4 px-5 py-4 text-center sm:grid-cols-5">
        {prayerTimes(state, addDays(startDate, day)).map(({ name, time }) => <div key={name}><dt className="text-xs text-quiet">{name}</dt><dd className="mt-1 text-sm font-semibold text-ink">{time}</dd></div>)}
      </dl>
      <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-line-soft px-5 py-3 text-sm">
        <a href={nearby('masjid')} target="_blank" rel="noreferrer" className="font-medium text-leaf hover:underline">Find a mosque or surau</a>
        <a href={nearby('halal food')} target="_blank" rel="noreferrer" className="font-medium text-leaf hover:underline">Find halal food</a>
        <a href="https://www.e-solat.gov.my/" target="_blank" rel="noreferrer" className="font-medium text-leaf hover:underline">Official times (JAKIM)</a>
        <p className="w-full text-xs text-quiet">Times are estimates and can differ from the official ones by a few minutes.</p>
      </div>
    </section>
  )
}
