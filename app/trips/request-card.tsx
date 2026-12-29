'use client'

import Link from 'next/link'
import { useState, useTransition } from 'react'
import { formatPrice } from '@/lib/guide-rates'
import { formatRange } from '@/lib/trip-dates'
import { acceptTripOffer, closeTripRequest, type RequestState } from './actions'

export type TripOffer = { id: string; hostName: string; hostHref: string; price: number; message: string; status: 'pending' | 'accepted' | 'declined' | 'withdrawn' }
export type TripRequest = { id: string; title: string; destination: string; details: string; startDate: string; endDate: string; guests: number; budget: number | null; status: 'open' | 'booked' | 'closed'; guideName: string | null; expired: boolean; offers: TripOffer[] }

export function RequestCard({ request }: { request: TripRequest }) {
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const isOpen = request.status === 'open' && !request.expired
  const label = isOpen ? 'Open' : request.status === 'booked' ? 'Booked' : 'Closed'

  function run(action: () => Promise<RequestState>, question: string) {
    if (!window.confirm(question)) return
    setError('')
    startTransition(async () => {
      const result = await action()
      if (result?.error) setError(result.error)
    })
  }

  return (
    <li className="glass-panel p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2"><h3 className="type-title text-ink">{request.title}</h3><span className={`rounded-full px-2 py-1 text-xs font-medium ${isOpen ? 'bg-warn text-amber' : request.status === 'booked' ? 'bg-good text-leaf' : 'bg-inset text-quiet'}`}>{label}</span></div>
          <p className="mt-1 text-sm text-quiet">{request.destination} · {formatRange(request.startDate, request.endDate)} · {request.guests} {request.guests === 1 ? 'guest' : 'guests'}{request.budget ? ` · Budget ${formatPrice(request.budget)}` : ''}{request.guideName ? ` · Sent to ${request.guideName}` : ''}</p>
        </div>
        {isOpen && <button type="button" disabled={pending} onClick={() => run(() => closeTripRequest(request.id), 'Close this request? Any offers will be declined.')} className="press h-10 rounded-full border border-line px-4 text-xs font-medium text-body hover:bg-inset disabled:opacity-50">Close request</button>}
      </div>
      {request.details && <details className="mt-4 text-sm"><summary className="cursor-pointer font-medium text-leaf">Details</summary><p className="mt-2 whitespace-pre-wrap text-soft">{request.details}</p></details>}
      {error && <p role="alert" className="mt-4 text-sm text-danger">{error}</p>}
      {request.offers.length ? (
        <ul className="mt-4 divide-y divide-line-soft border-t border-line-soft">
          {request.offers.map((offer) => (
            <li key={offer.id} className="flex flex-wrap items-center justify-between gap-4 py-4 last:pb-0">
              <div className="min-w-0 flex-1">
                <p className="text-sm"><Link href={offer.hostHref} className="font-medium text-ink hover:underline">{offer.hostName}</Link> <span className="font-semibold text-ink">· {formatPrice(offer.price)}</span> <span className="text-quiet">in total</span></p>
                {offer.message && <p className="mt-1 whitespace-pre-wrap text-sm text-soft">{offer.message}</p>}
              </div>
              {offer.status === 'pending' && isOpen
                ? <button type="button" disabled={pending} onClick={() => run(() => acceptTripOffer(offer.id), `Accept ${offer.hostName}’s offer of ${formatPrice(offer.price)}? This confirms the booking and declines the others.`)} className="press h-10 rounded-full bg-leaf-fill px-6 text-sm font-medium text-white hover:bg-leaf-hover disabled:opacity-50">{pending ? 'Working…' : 'Accept offer'}</button>
                : <span className={`text-xs font-medium capitalize ${offer.status === 'accepted' ? 'text-leaf' : 'text-quiet'}`}>{offer.status === 'pending' ? 'expired' : offer.status}</span>}
            </li>
          ))}
        </ul>
      ) : isOpen && <p className="mt-4 border-t border-line-soft pt-4 text-sm text-quiet">No offers yet. We will show a notification when one arrives.</p>}
    </li>
  )
}
