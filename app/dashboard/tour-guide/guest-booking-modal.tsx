'use client'

import Link from 'next/link'
import { MessageCircle } from 'lucide-react'
import { Modal } from '@/components/modal'

export type GuestBookingDetails = {
  id: string
  booking_date: string
  num_pax: number
  total_price_rmy: number
  status: string
  payment_status: string
  packageTitle: string
  guestName: string
  guestAvatarUrl: string | null
  guestCountry: string | null
  guestTravelStyle: string | null
  guestNumPax: number
  guest?: {
    age: number | null
    phone: string | null
    plannedVisitDate: string | null
    destinations: string[]
    groupType: string | null
    groupAgeRange: string | null
    dietary: string | null
    specialRequirements: string | null
    budgetPerPerson: number | null
  }
  conversationId?: string | null
  chatIncludesAgency?: boolean
}

const fullDate = new Intl.DateTimeFormat('en-MY', { dateStyle: 'full' })
const mediumDate = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' })
const money = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })

/** The "View guest" popup on the tour guide dashboard. */
export function GuestBookingModal({ booking, onClose }: { booking: GuestBookingDetails | null; onClose: () => void }) {
  const guest = booking?.guest
  const chatLabel = booking?.chatIncludesAgency ? 'Chat with guest and agency' : 'Chat with guest'

  return (
    <Modal
      open={Boolean(booking)}
      onClose={onClose}
      eyebrow="Guest booking"
      title={booking?.guestName ?? 'Guest'}
      footer={booking && (
        <>
          <button type="button" onClick={onClose} className="h-10 border border-line px-4 text-sm font-medium text-body hover:bg-inset rounded-full press">Close</button>
          <Link
            href={booking.conversationId ? `/messages/${booking.conversationId}` : '/messages'}
            className="inline-flex h-10 items-center gap-2 bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover rounded-full press"
          >
            <MessageCircle className="h-4 w-4" /> {booking.conversationId ? chatLabel : 'Open messages'}
          </Link>
        </>
      )}
    >
      {booking && (
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <GuestAvatar name={booking.guestName} src={booking.guestAvatarUrl} />
            <div className="min-w-0">
              <p className="truncate font-medium text-ink">{booking.guestName}</p>
              <p className="mt-0.5 text-sm text-soft">
                {[booking.guestCountry, booking.guestTravelStyle ? `${capitalize(booking.guestTravelStyle)} traveler` : null].filter(Boolean).join(' · ') || 'Traveler'}
              </p>
            </div>
          </div>

          <section>
            <p className="text-xs font-semibold uppercase text-quiet">Booking details</p>
            <dl className="mt-2 grid gap-0 border-y border-line sm:grid-cols-2">
              <Detail label="Tour" value={booking.packageTitle} wide />
              <Detail label="Date" value={fullDate.format(new Date(`${booking.booking_date}T12:00:00`))} />
              <Detail label="Guests" value={`${booking.num_pax} ${booking.num_pax === 1 ? 'guest' : 'guests'}`} />
              <Detail label="Total" value={`RM ${money.format(Number(booking.total_price_rmy))}`} />
              <Detail label="Booking status" value={capitalize(booking.status)} tone={booking.status === 'confirmed' ? 'good' : 'pending'} />
              <Detail label="Payment" value={capitalize(booking.payment_status.replace(/_/g, ' '))} />
            </dl>
          </section>

          {guest && (
            <section>
              <p className="text-xs font-semibold uppercase text-clay">About the guest</p>
              <dl className="mt-2 grid gap-0 border-y border-line sm:grid-cols-2">
                {guest.phone && <Detail label="Phone" value={guest.phone} />}
                <Detail label="Age" value={guest.age === null ? 'Not specified' : String(guest.age)} />
                <Detail label="Group" value={`${guest.groupType ? `${capitalize(guest.groupType)} · ` : ''}${booking.guestNumPax} ${booking.guestNumPax === 1 ? 'guest' : 'guests'}`} />
                <Detail label="Group age range" value={guest.groupAgeRange || 'Not specified'} />
                <Detail label="Planned visit" value={guest.plannedVisitDate ? mediumDate.format(new Date(`${guest.plannedVisitDate}T12:00:00`)) : 'Not set'} />
                <Detail label="Budget per guest" value={guest.budgetPerPerson === null ? 'Flexible' : `RM ${Number(guest.budgetPerPerson).toLocaleString('en-MY')}`} />
                <Detail label="Destinations" value={guest.destinations.join(', ') || 'None listed'} wide />
                <Detail label="Dietary" value={guest.dietary || 'No requirements listed'} wide />
                <Detail label="Other needs" value={guest.specialRequirements || 'No extra requirements'} wide />
              </dl>
            </section>
          )}
        </div>
      )}
    </Modal>
  )
}

function Detail({ label, value, wide = false, tone }: { label: string; value: string; wide?: boolean; tone?: 'good' | 'pending' }) {
  const toneClass = tone === 'good' ? 'text-leaf' : tone === 'pending' ? 'text-clay' : 'text-body'
  return (
    <div className={`border-b border-line-soft py-3 last:border-b-0 sm:pr-3 ${wide ? 'sm:col-span-2' : ''}`}>
      <dt className="text-xs text-faint">{label}</dt>
      <dd className={`mt-1 text-sm font-medium ${toneClass}`}>{value}</dd>
    </div>
  )
}

function GuestAvatar({ name, src }: { name: string; src: string | null }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" className="h-12 w-12 shrink-0 rounded-full object-cover" />
  }
  return (
    <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-leaf-fill font-semibold text-white">
      {name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase() || 'G'}
    </span>
  )
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1)
}
