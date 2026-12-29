'use client'

import { useState, useTransition } from 'react'
import { Check, CheckCheck } from 'lucide-react'
import { setBookingStatus, type HostBookingStatus } from '@/app/dashboard/booking-actions'

const primaryClass = 'press inline-flex h-10 items-center gap-2 rounded-full bg-leaf-fill px-4 text-xs font-medium text-white hover:bg-leaf-hover disabled:opacity-50'

/** The host's next step for a booking. `today` is the date in Malaysia. */
export function BookingStatusActions({ bookingId, status, date, today }: { bookingId: string; status: string; date: string; today: string }) {
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()

  function change(next: HostBookingStatus) {
    if (next === 'cancelled' && !window.confirm('Decline this booking? This cannot be undone.')) return
    setError('')
    startTransition(async () => {
      const result = await setBookingStatus(bookingId, next).catch(() => ({ error: 'The booking could not be updated. Try again.' }))
      if (result.error) setError(result.error)
    })
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === 'pending' && <>
        {date >= today && <button type="button" disabled={pending} onClick={() => change('confirmed')} className={primaryClass}><Check className="h-4 w-4" /> Confirm</button>}
        <button type="button" disabled={pending} onClick={() => change('cancelled')} className="press h-10 rounded-full border border-danger px-4 text-xs font-medium text-danger hover:bg-bad disabled:opacity-50">Decline</button>
      </>}
      {status === 'confirmed' && (date <= today
        ? <button type="button" disabled={pending} onClick={() => change('completed')} className={primaryClass}><CheckCheck className="h-4 w-4" /> Mark complete</button>
        : <span className="text-xs font-medium text-leaf">Confirmed</span>)}
      {error && <p role="alert" className="w-full text-xs text-danger">{error}</p>}
    </div>
  )
}
