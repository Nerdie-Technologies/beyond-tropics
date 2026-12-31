'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { Flag, Undo2 } from 'lucide-react'
import { Modal } from '@/components/modal'
import { flagJobCorrection } from './actions'

/** A job one of the agency's guides marked cancelled after its date. */
export type AgencyJobCorrection = {
  id: string
  guideName: string
  job_title: string
  job_date: string
  previous_status: string
  earnings_rmy: number
  was_paid: boolean
  reason: string
  created_at: string
  flagged_at: string | null
  flag_note: string | null
  undone_at: string | null
  isAgencyJob: boolean
}

const dateFormat = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', year: 'numeric' })
const formatDay = (day: string) => dateFormat.format(new Date(`${day}T12:00:00`))
const ringgit = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })

export function JobCorrectionsPanel({ corrections }: { corrections: AgencyJobCorrection[] }) {
  const [flagging, setFlagging] = useState<AgencyJobCorrection | null>(null)
  if (!corrections.length) return null

  return (
    <section id="job-corrections" aria-labelledby="job-corrections-title" className="scroll-mt-24 mt-8 glass-panel">
      <div className="border-b border-line-soft px-4 sm:px-6 py-4">
        <p className="type-eyebrow text-clay">Corrections</p>
        <h2 id="job-corrections-title" className="type-h2 mt-1 text-ink">Jobs guides marked cancelled</h2>
        <p className="mt-1 text-sm text-quiet">A guide can mark a past job cancelled when it did not happen, so their earnings stay right. If one looks wrong, ask Beyond Tropics to review it.</p>
      </div>
      <ul className="divide-y divide-line-soft">
        {corrections.map((correction) => (
          <li key={correction.id} className="flex flex-col justify-between gap-4 px-4 sm:px-6 py-4 sm:flex-row sm:items-start">
            <div className="min-w-0 text-xs text-quiet">
              <p className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-medium text-ink">{correction.job_title}</span>
                {correction.undone_at && <span className="inline-flex items-center gap-1 rounded-full bg-inset px-2 py-1 font-medium text-soft"><Undo2 className="h-3 w-3" /> Undone by Beyond Tropics</span>}
                {!correction.undone_at && correction.flagged_at && <span className="inline-flex items-center gap-1 rounded-full bg-warn px-2 py-1 font-medium text-amber"><Flag className="h-3 w-3" /> Review requested</span>}
              </p>
              <p className="mt-1">
                {correction.guideName} · {correction.isAgencyJob ? 'Agency job' : 'Guest booking'} on {formatDay(correction.job_date)} · was {correction.previous_status} · RM {ringgit.format(correction.earnings_rmy)}{correction.was_paid ? ' · guest had paid' : ''} · changed {formatDay(correction.created_at.slice(0, 10))}
              </p>
              <p className="mt-1 text-soft">Guide’s reason: {correction.reason}</p>
              {correction.flag_note && <p className="mt-1">Your note: {correction.flag_note}</p>}
            </div>
            {!correction.undone_at && !correction.flagged_at && (
              <button type="button" onClick={() => setFlagging(correction)} className="press inline-flex h-10 shrink-0 items-center gap-2 rounded-full border border-line px-4 text-xs font-medium text-body hover:bg-inset"><Flag className="h-4 w-4" /> Ask for a review</button>
            )}
          </li>
        ))}
      </ul>

      <Modal open={flagging !== null} onClose={() => setFlagging(null)} eyebrow="Correction" title="Ask Beyond Tropics to review">
        {flagging && <FlagForm key={flagging.id} correction={flagging} onDone={() => setFlagging(null)} />}
      </Modal>
    </section>
  )
}

function FlagForm({ correction, onDone }: { correction: AgencyJobCorrection; onDone: () => void }) {
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const note = String(new FormData(event.currentTarget).get('note') ?? '')
    setError('')
    startTransition(async () => {
      const result = await flagJobCorrection(correction.id, note).catch(() => ({ error: 'The review could not be requested. Try again.' }))
      if (result.error) setError(result.error)
      else onDone()
    })
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <p className="text-sm text-soft">{correction.guideName} marked “{correction.job_title}” on {formatDay(correction.job_date)} as cancelled. Beyond Tropics will look at it and can put the job back if it did happen.</p>
      <label className="block space-y-2 text-xs font-medium text-soft">
        <span>What happened? (optional)</span>
        <textarea name="note" maxLength={500} rows={3} className="w-full rounded-xl border border-line bg-surface px-4 py-2 text-sm text-ink focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15" />
      </label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-2 border-t border-line-soft pt-4">
        <button type="button" onClick={onDone} className="press h-10 rounded-full border border-line px-4 text-sm font-medium text-body hover:bg-inset">Cancel</button>
        <button type="submit" disabled={pending} className="press h-10 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50">{pending ? 'Sending…' : 'Ask for a review'}</button>
      </div>
    </form>
  )
}
