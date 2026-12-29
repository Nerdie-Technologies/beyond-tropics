'use client'

import Link from 'next/link'
import { useState, type FormEvent, type ReactNode } from 'react'
import { CalendarDays, MapPin, Users } from 'lucide-react'
import { inputClass, labelClass, outlineClass, primaryClass, smallClass, smallPrimaryClass } from '@/components/form-classes'
import { Modal } from '@/components/modal'
import { useRun } from '@/components/use-run'
import { countGuests, formatDate, formatRinggit, type GroupRequestRow, type GroupTraveller, type GroupTripRow } from '@/lib/trip-types'
import { answerGroupRequest, endGroupRequest, inviteTraveller, requestToJoin } from './actions'

function Heading({ id, title, detail }: { id: string; title: string; detail?: string }) {
  return <><h2 id={id} className="text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{title}</h2>{detail && <p className="mt-1 text-sm text-quiet">{detail}</p>}</>
}

function Face({ name, src }: { name: string; src: string | null }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img src={src} alt="" className="h-11 w-11 shrink-0 rounded-full object-cover" />
  return <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-good font-semibold text-leaf">{name.slice(0, 1).toUpperCase()}</span>
}

const STATUS_TEXT: Record<GroupRequestRow['status'], string> = { pending: 'Waiting for an answer', accepted: 'On the trip', declined: 'Declined', withdrawn: 'Taken back', left: 'No longer on the trip' }

export function RequestList({ requests }: { requests: GroupRequestRow[] }) {
  if (!requests.length) return null
  const sorted = [...requests].sort((a, b) => Number(b.needs_answer) - Number(a.needs_answer))
  return (
    <section id="requests" aria-labelledby="group-requests-title" className="mt-8 scroll-mt-24">
      <Heading id="group-requests-title" title="Your requests" />
      <ul className="glass-panel mt-4 divide-y divide-line-soft">{sorted.map((request) => <RequestItem key={request.id} request={request} />)}</ul>
    </section>
  )
}

function RequestItem({ request }: { request: GroupRequestRow }) {
  const { run, error, pending } = useRun()
  const other = request.other_name ?? 'A guest'
  const people = request.pax > 1 ? ` for ${request.pax} people` : ''
  const headline = request.kind === 'join'
    ? request.is_my_trip ? `${other} asked to join${people}` : `You asked to join ${other}${people}`
    : request.is_my_trip ? `You invited ${other}` : `${other} invited you`
  return (
    <li className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
      <div className="min-w-0 flex-1 basis-60">
        <p className="text-sm font-medium text-ink">{headline}</p>
        <p className="mt-1 text-xs text-quiet">{request.title} · {formatDate(request.trip_date)} · about {formatRinggit(Number(request.price_each))} each</p>
        {request.needs_answer && request.other_intro && <p className="mt-2 text-sm text-soft">{request.other_intro}</p>}
        {request.message && <p className="mt-1 break-words text-sm text-soft">“{request.message}”</p>}
        {!request.needs_answer && <p className="mt-1 text-xs text-quiet">{STATUS_TEXT[request.status]}</p>}
        {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {request.needs_answer ? <>
          <button type="button" disabled={pending} aria-label={`Accept: ${headline}`} onClick={() => run(() => answerGroupRequest(request.id, true))} className={smallPrimaryClass}>Accept</button>
          <button type="button" disabled={pending} aria-label={`Decline: ${headline}`} onClick={() => run(() => answerGroupRequest(request.id, false))} className={smallClass}>Decline</button>
        </> : request.status === 'pending' ? (
          <button type="button" disabled={pending} onClick={() => run(() => endGroupRequest(request.id))} className={smallClass}>Take back</button>
        ) : request.status === 'accepted' ? <>
          {request.conversation_id && <Link href={`/messages/${request.conversation_id}`} className={smallPrimaryClass}>Group chat</Link>}
          <button type="button" disabled={pending} onClick={() => { if (window.confirm(request.is_my_trip ? `Remove ${other} from this trip?` : 'Leave this trip?')) run(() => endGroupRequest(request.id)) }} className={smallClass}>{request.is_my_trip ? `Remove ${other}` : 'Leave trip'}</button>
        </> : null}
      </div>
    </li>
  )
}

export function TripList({ trips, canAsk }: { trips: GroupTripRow[]; canAsk: boolean }) {
  const [selected, setSelected] = useState<GroupTripRow | null>(null)
  return (
    <section aria-labelledby="open-trips-title" className="mt-10">
      <Heading id="open-trips-title" title="Trips with room" detail="Booked by other guests, with their host’s agreement." />
      {trips.length ? (
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {trips.map((trip) => (
            <li key={trip.booking_id} className="glass-panel flex flex-col p-5">
              <p className="text-lg font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{trip.title}</p>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-soft">
                <Fact icon={<CalendarDays className="h-4 w-4 text-clay" />}>{formatDate(trip.trip_date)}</Fact>
                {trip.location && <Fact icon={<MapPin className="h-4 w-4 text-clay" />}>{trip.location}</Fact>}
                <Fact icon={<Users className="h-4 w-4 text-clay" />}>{countGuests(trip.guests)}, room for {trip.spots} more</Fact>
              </p>
              <div className="mt-4 flex items-start gap-3">
                <Face name={trip.display_name} src={trip.avatar_url} />
                <div className="min-w-0 text-sm"><p className="font-medium text-ink">{trip.display_name}</p>{(trip.note || trip.intro) && <p className="mt-0.5 break-words text-soft">{trip.note || trip.intro}</p>}</div>
              </div>
              <p className="mt-4 text-xs text-quiet">{trip.host_name && `Hosted by ${trip.host_name}`}{trip.muslim_friendly && ' · Muslim-friendly'}</p>
              <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
                <p className="text-sm font-semibold text-ink">{trip.price_is_shared ? `${formatRinggit(Number(trip.price_each) * trip.guests)} shared by everyone` : `${formatRinggit(Number(trip.price_each))} each`}</p>
                {trip.request_status === 'pending' ? <span className="text-sm text-quiet">{STATUS_TEXT.pending}</span>
                  : trip.request_status === 'declined' ? <span className="text-sm text-quiet">Declined</span>
                    : canAsk ? <button type="button" onClick={() => setSelected(trip)} aria-label={`Ask to join ${trip.title}`} className={smallPrimaryClass}>Ask to join</button>
                      : <a href="#profile" className="text-sm font-medium text-leaf hover:underline">Fill in your profile to ask</a>}
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="mt-4 border-y border-dashed border-line py-8 text-center text-sm text-quiet">No open trips right now. You can open one of your own from its trip page.</p>}
      <Modal open={selected !== null} onClose={() => setSelected(null)} title={selected ? `Ask to join ${selected.title}` : 'Ask to join'}>
        {selected && <MessageForm key={selected.booking_id} max={Math.min(10, selected.spots)} submitLabel="Send request" placeholder="Say hello, and why this trip suits you" onSend={(message, pax) => requestToJoin(selected.booking_id, pax, message)} onDone={() => setSelected(null)}><p className="text-sm text-soft">{selected.display_name} will see your group profile. If they accept, you join the group chat and the booking.</p></MessageForm>}
      </Modal>
    </section>
  )
}

export function TravellerList({ travellers, myTrips }: { travellers: GroupTraveller[]; myTrips: { id: string; title: string; date: string }[] }) {
  const [selected, setSelected] = useState<GroupTraveller | null>(null)
  const [tripId, setTripId] = useState('')
  const chosenTrip = tripId || myTrips[0]?.id
  return (
    <section aria-labelledby="travellers-title" className="mt-10">
      <Heading id="travellers-title" title="Guests open to joining" detail={myTrips.length ? 'Invite someone to one of your open trips.' : 'To invite someone, first open one of your trips from its trip page.'} />
      {travellers.length ? (
        <ul className="mt-4 grid gap-4 md:grid-cols-2">
          {travellers.map((traveller) => (
            <li key={traveller.id} className="glass-panel flex items-start gap-3 p-5">
              <Face name={traveller.display_name} src={traveller.avatar_url} />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-medium text-ink">{traveller.display_name}{traveller.country && <span className="font-normal text-quiet"> · {traveller.country}</span>}</p>
                {traveller.intro && <p className="mt-1 whitespace-pre-wrap break-words text-soft">{traveller.intro}</p>}
                <p className="mt-1 text-xs text-quiet">{[traveller.destinations, traveller.date_from && `from ${formatDate(traveller.date_from)}`, traveller.date_to && `until ${formatDate(traveller.date_to)}`].filter(Boolean).join(' · ')}</p>
              </div>
              {myTrips.length > 0 && <button type="button" onClick={() => setSelected(traveller)} aria-label={`Invite ${traveller.display_name}`} className={smallClass}>Invite</button>}
            </li>
          ))}
        </ul>
      ) : <p className="mt-4 border-y border-dashed border-line py-8 text-center text-sm text-quiet">Nobody is open to joining right now.</p>}
      <Modal open={selected !== null} onClose={() => setSelected(null)} title={selected ? `Invite ${selected.display_name}` : 'Invite'}>
        {selected && <MessageForm key={selected.id} submitLabel="Send invitation" placeholder="Tell them about the trip" onSend={(message) => inviteTraveller(selected.id, chosenTrip, message)} onDone={() => setSelected(null)}>
          <label className={labelClass}><span>Trip</span><select value={chosenTrip} onChange={(event) => setTripId(event.target.value)} className={inputClass}>{myTrips.map((trip) => <option key={trip.id} value={trip.id}>{trip.title} · {formatDate(trip.date)}</option>)}</select></label>
        </MessageForm>}
      </Modal>
    </section>
  )
}

const Fact = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => <span className="inline-flex items-center gap-1.5">{icon}{children}</span>

function MessageForm({ max, submitLabel, placeholder, onSend, onDone, children }: { max?: number; submitLabel: string; placeholder: string; onSend: (message: string, pax: number) => Promise<{ error?: string }>; onDone: () => void; children: ReactNode }) {
  const { run, error, pending } = useRun()
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    run(() => onSend(String(form.get('message')), Number(form.get('pax') ?? 1)), onDone)
  }
  return (
    <form onSubmit={submit} className="space-y-4">
      {children}
      {max !== undefined && <label className={labelClass}><span>How many of you</span><input name="pax" type="number" min={1} max={max} defaultValue={1} required className={inputClass} /></label>}
      <label className={labelClass}><span>Message</span><textarea name="message" rows={3} maxLength={500} placeholder={placeholder} className={inputClass} /></label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-2"><button type="button" onClick={onDone} className={outlineClass}>Cancel</button><button type="submit" disabled={pending} className={primaryClass}>{pending ? 'Sending…' : submitLabel}</button></div>
    </form>
  )
}
