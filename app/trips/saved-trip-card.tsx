'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { formatPrice } from '@/lib/guide-rates'
import type { SavedTrip } from '@/lib/saved-trips'
import { formatRange } from '@/lib/trip-dates'
import { deleteTrip } from './actions'
import { TripDays } from './trip-days'

const quietButton = 'press inline-flex h-10 items-center rounded-full border border-line px-4 text-xs font-medium text-body hover:bg-inset disabled:opacity-50'

export function SavedTripCard({ trip, canRequest }: { trip: SavedTrip; canRequest: boolean }) {
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()

  function remove() {
    if (!window.confirm(`Delete “${trip.title}”? This cannot be undone.`)) return
    startTransition(async () => setError((await deleteTrip(trip.id)).error ?? ''))
  }

  return (
    <li className="glass-panel p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h3 className="type-title text-ink">{trip.title}</h3>
          <p className="mt-1 text-sm text-quiet">{trip.destination} · {formatRange(trip.startDate, trip.endDate)} · {trip.guests} {trip.guests === 1 ? 'guest' : 'guests'}{trip.budget ? ` · Budget ${formatPrice(trip.budget)}` : ''}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canRequest && <Link href={`/trips?trip=${trip.id}#request`} className="press inline-flex h-10 items-center rounded-full bg-coral-fill px-4 text-xs font-medium text-white hover:bg-coral-hover">Get offers</Link>}
          <Link href={`/trips/${trip.id}`} className={quietButton}>Edit</Link>
          <button type="button" disabled={pending} onClick={remove} className={`${quietButton} text-danger`}>{pending ? 'Deleting…' : 'Delete'}</button>
        </div>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-danger">{error}</p>}
      <details className="mt-4 text-sm"><summary className="cursor-pointer font-medium text-leaf">See the plan</summary>{trip.summary && <p className="mt-4 text-soft">{trip.summary}</p>}<TripDays trip={trip} /></details>
    </li>
  )
}
