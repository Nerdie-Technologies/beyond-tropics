'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { Ban, Flag, Undo2 } from 'lucide-react'
import { Modal } from '@/components/modal'
import { formatRinggit } from './earnings-format'
import { correctPastJob } from './job-actions'

/** A past tour or agency job the guide can mark cancelled. */
export type CorrectableJob = {
  kind: 'booking' | 'agency'
  id: string
  title: string
  /** The tour date, or the last day of an agency job. */
  date: string
  detail: string
  amount: number
  /** Whether the job is counted in earnings today. */
  counted: boolean
  state: string
}

export type JobCorrection = {
  id: string
  booking_id: string | null
  request_id: string | null
  job_date: string
  job_title: string
  previous_status: string
  earnings_rmy: number
  reason: string
  created_at: string
  flagged_at: string | null
  flag_note: string | null
  undone_at: string | null
}

const COLLAPSED_COUNT = 5
const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' })
const formatDay = (day: string) => dateFormat.format(new Date(`${day}T12:00:00`))

export function JobCorrections({ jobs, corrections }: { jobs: CorrectableJob[]; corrections: JobCorrection[] }) {
  const [correcting, setCorrecting] = useState<CorrectableJob | null>(null)
  const [showAll, setShowAll] = useState(false)

  return (
    <section aria-labelledby="finished-jobs-title" className="mt-8 glass-panel">
      <div className="border-b border-line-soft px-4 sm:px-6 py-4">
        <p className="type-eyebrow text-clay">Last 12 months</p>
        <h2 id="finished-jobs-title" className="type-h2 mt-1 text-ink">Finished jobs</h2>
        <p className="mt-1 text-sm text-quiet">If a tour or agency job was cancelled but still shows here, mark it cancelled so your earnings stay right. The agency and Beyond Tropics see each change and your reason.</p>
      </div>
      {jobs.length ? (
        <ul className="divide-y divide-line-soft">
          {(showAll ? jobs : jobs.slice(0, COLLAPSED_COUNT)).map((job) => (
            <li key={`${job.kind}-${job.id}`} className="flex flex-wrap items-center justify-between gap-4 px-4 sm:px-6 py-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{job.title}</p>
                <p className="mt-1 text-xs text-quiet">{[formatDay(job.date), job.kind === 'agency' ? 'Agency job' : 'Beyond Tropics tour', job.detail, job.state].join(' · ')}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className={`text-sm font-semibold ${job.counted ? 'text-ink' : 'text-quiet'}`}>{formatRinggit(job.amount)}</span>
                <button type="button" onClick={() => setCorrecting(job)} className="press inline-flex h-10 items-center gap-2 rounded-full border border-danger px-4 text-xs font-medium text-danger hover:bg-bad"><Ban className="h-4 w-4" /> Mark cancelled</button>
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="px-4 sm:px-6 py-8 text-center text-sm text-quiet">Tours and agency jobs from the last 12 months will be listed here.</p>}
      {jobs.length > COLLAPSED_COUNT && (
        <button type="button" onClick={() => setShowAll(!showAll)} className="w-full border-t border-line-soft px-4 sm:px-6 py-4 text-sm font-medium text-leaf hover:underline">{showAll ? 'Show fewer' : `Show all ${jobs.length} jobs`}</button>
      )}

      {corrections.length > 0 && (
        <div className="border-t border-line-soft px-4 sm:px-6 py-4">
          <h3 className="text-sm font-medium text-ink">Jobs you marked cancelled</h3>
          <ul className="mt-2 divide-y divide-line-soft">
            {corrections.map((correction) => (
              <li key={correction.id} className="py-3 text-xs text-quiet">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-ink">{correction.job_title}</span>
                  <span>{formatDay(correction.job_date)} · {formatRinggit(correction.earnings_rmy)} removed · changed {formatDay(correction.created_at.slice(0, 10))}</span>
                  {correction.undone_at && <span className="inline-flex items-center gap-1 rounded-full bg-inset px-2 py-1 font-medium text-soft"><Undo2 className="h-3 w-3" /> Undone by Beyond Tropics</span>}
                  {!correction.undone_at && correction.flagged_at && <span className="inline-flex items-center gap-1 rounded-full bg-warn px-2 py-1 font-medium text-amber"><Flag className="h-3 w-3" /> Agency asked for a review</span>}
                </p>
                <p className="mt-1">Your reason: {correction.reason}</p>
                {correction.flag_note && !correction.undone_at && <p className="mt-1">Agency note: {correction.flag_note}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Modal open={correcting !== null} onClose={() => setCorrecting(null)} eyebrow="Correct a past job" title="Mark this job cancelled">
        {correcting && <CorrectionForm key={`${correcting.kind}-${correcting.id}`} job={correcting} onDone={() => setCorrecting(null)} />}
      </Modal>
    </section>
  )
}

function CorrectionForm({ job, onDone }: { job: CorrectableJob; onDone: () => void }) {
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const reason = String(new FormData(event.currentTarget).get('reason') ?? '')
    setError('')
    startTransition(async () => {
      const result = await correctPastJob(job.kind, job.id, reason).catch(() => ({ error: 'The job could not be updated. Try again.' }))
      if (result.error) setError(result.error)
      else onDone()
    })
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="rounded-xl bg-inset px-4 py-3 text-sm">
        <p className="font-medium text-ink">{job.title}</p>
        <p className="mt-1 text-xs text-quiet">{formatDay(job.date)} · {job.detail}</p>
      </div>
      <p className="text-sm text-soft">
        {job.counted
          ? `${formatRinggit(job.amount)} will come off your earnings.`
          : 'This job is not in your earnings yet, and will stay out.'}
        {job.kind === 'agency' ? ' The agency will see that you marked it cancelled, and why.' : ' The booking will show as cancelled to everyone on it, and the agency, if any, will see your reason.'}
        {' '}Only Beyond Tropics can undo this.
      </p>
      <label className="block space-y-2 text-xs font-medium text-soft">
        <span>Why didn’t this job happen?</span>
        <textarea name="reason" required minLength={5} maxLength={500} rows={3} placeholder="The guests cancelled the day before and the agency did not update it." className="w-full rounded-xl border border-line bg-surface px-4 py-2 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15" />
      </label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-2 border-t border-line-soft pt-4">
        <button type="button" onClick={onDone} className="press h-10 rounded-full border border-line px-4 text-sm font-medium text-body hover:bg-inset">Keep as it is</button>
        <button type="submit" disabled={pending} className="press h-10 rounded-full bg-danger px-4 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50">{pending ? 'Saving…' : 'Mark cancelled'}</button>
      </div>
    </form>
  )
}
