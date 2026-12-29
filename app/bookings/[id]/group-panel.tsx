'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { inputClass, labelClass, outlineClass, primaryClass } from '@/components/form-classes'
import { useRun } from '@/components/use-run'
import type { BookingTrip } from '@/lib/trip-types'
import { answerGroupTrip, setGroupTrip } from './actions'

const spotsText = (spots: number) => `${spots} ${spots === 1 ? 'spot' : 'spots'}`

/** Lets the person who booked open their trip to other guests, if the host agrees. */
export function GroupPanel({ bookingId, isHost, group, profileOpen, room }: { bookingId: string; isHost: boolean; group: BookingTrip['group']; profileOpen: boolean; room: number }) {
  const { run, error, pending } = useRun()
  const [editing, setEditing] = useState(false)
  const active = group && (group.status === 'open' || group.status === 'waiting')
  if (isHost && !active) return null

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    run(() => setGroupTrip(bookingId, true, Number(form.get('spots')), String(form.get('note'))), () => setEditing(false))
  }

  return (
    <section id="group" aria-labelledby="group-title" className="glass-panel mt-6 scroll-mt-24">
      <div className="border-b border-line-soft px-5 py-4">
        <h2 id="group-title" className="text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Share this trip</h2>
        <p className="mt-1 text-sm text-quiet">{isHost ? 'Your guest wants other travellers to join.' : 'Let other guests ask to join and share the guide with you.'}</p>
      </div>
      <div className="px-5 py-4 text-sm">
        {isHost && group ? (
          group.status === 'waiting' ? (
            <>
              <p className="text-body">They would open {spotsText(group.spots)} to other guests. You can take everyone on the same day, or say no.</p>
              {group.note && <p className="mt-2 text-soft">“{group.note}”</p>}
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" disabled={pending} onClick={() => run(() => answerGroupTrip(bookingId, true))} className={primaryClass}>Agree</button>
                <button type="button" disabled={pending} onClick={() => run(() => answerGroupTrip(bookingId, false))} className={outlineClass}>Decline</button>
              </div>
            </>
          ) : <p className="text-body">Open to others, with {spotsText(group.spots)} left. The guest count above grows as people join.</p>
        ) : active && !editing ? (
          <>
            <p className="font-medium text-ink">{group.status === 'open' ? `Open, with ${spotsText(group.spots)} left` : 'Waiting for your host to agree'}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {group.status === 'open' && <Link href="/groups" className={primaryClass}>See requests</Link>}
              <button type="button" disabled={pending} onClick={() => setEditing(true)} className={outlineClass}>Change</button>
              <button type="button" disabled={pending} onClick={() => run(() => setGroupTrip(bookingId, false, 0, ''))} className={outlineClass}>Close to others</button>
            </div>
          </>
        ) : room < 1 ? <p className="text-quiet">This tour is already full.</p>
          : !profileOpen ? <p className="text-body">First <Link href="/groups#profile" className="font-medium text-leaf hover:underline">open your group profile</Link>, so people know who they would travel with.</p>
            : (
              <form onSubmit={submit} className="grid gap-4 sm:grid-cols-[8rem_1fr]">
                {group?.status === 'declined' && <p className="text-quiet sm:col-span-2">Your host said no last time. You can ask again after talking to them.</p>}
                <label className={labelClass}><span>Spots to open</span><input name="spots" type="number" min={1} max={room} required defaultValue={Math.min(Math.max(group?.spots ?? 2, 1), room)} className={inputClass} /></label>
                <label className={labelClass}><span>Note (optional)</span><input name="note" maxLength={300} defaultValue={group?.note} placeholder="Easy pace, lots of food stops" className={inputClass} /></label>
                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  <button type="submit" disabled={pending} className={primaryClass}>{pending ? 'Sending…' : 'Ask my host'}</button>
                  {editing && <button type="button" onClick={() => setEditing(false)} className={outlineClass}>Cancel</button>}
                </div>
              </form>
            )}
        {error && <p role="alert" className="mt-3 text-danger">{error}</p>}
      </div>
    </section>
  )
}
