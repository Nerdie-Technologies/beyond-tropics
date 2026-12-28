'use client'

import { useActionState } from 'react'
import { requestTourBooking, type BookingActionState } from './actions'

const initialState: BookingActionState = {}

export function BookingRequestForm({
  packageId,
  maxGroupSize,
  defaultGuests,
  guideHosted,
  availableDates,
  today,
}: {
  packageId: string
  maxGroupSize: number
  defaultGuests: number
  guideHosted: boolean
  availableDates: string[]
  today: string
}) {
  const [state, formAction, isPending] = useActionState(requestTourBooking, initialState)
  const canRequest = !guideHosted || availableDates.length > 0
  return (
    <form action={formAction} className="mt-5 grid gap-4 border-b border-[#CFCFC4] pb-6 sm:grid-cols-2">
      <input type="hidden" name="packageId" value={packageId} />
      <label className="space-y-2 text-sm font-medium text-[#425349]">Booking date
        {guideHosted ? (
          <select name="bookingDate" required defaultValue="" className={inputClass}>
            <option value="" disabled>Select an available date</option>
            {availableDates.map((date) => <option key={date} value={date}>{new Intl.DateTimeFormat('en-MY', { dateStyle: 'full' }).format(new Date(`${date}T12:00:00`))}</option>)}
          </select>
        ) : <input name="bookingDate" type="date" min={today} required className={inputClass} />}
      </label>
      <label className="space-y-2 text-sm font-medium text-[#425349]">Guests
        <input name="numPax" type="number" min="1" max={maxGroupSize} defaultValue={Math.min(defaultGuests, maxGroupSize)} required className={inputClass} />
      </label>
      {guideHosted && !availableDates.length && <p className="text-sm text-[#A34738] sm:col-span-2">This guide has not opened any future dates yet. Choose another package or check back later.</p>}
      {state.error && <p role="alert" className="text-sm text-[#A34738] sm:col-span-2">{state.error}</p>}
      {state.fieldErrors && Object.values(state.fieldErrors).flat().map((error) => <p role="alert" key={error} className="text-sm text-[#A34738] sm:col-span-2">{error}</p>)}
      <button type="submit" disabled={isPending || !canRequest} className="h-11 bg-[#F0624A] px-5 text-sm font-medium text-white hover:bg-[#D9513D] disabled:cursor-not-allowed disabled:opacity-50 sm:col-span-2 sm:justify-self-start">{isPending ? 'Sending request…' : 'Send booking request'}</button>
    </form>
  )
}

const inputClass = 'w-full border border-[#CFD4CC] bg-white px-3 py-2.5 text-sm text-[#25392C] focus:border-[#3B765B] focus:outline-none focus:ring-2 focus:ring-[#3B765B]/15'
