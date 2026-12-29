'use client'

import { startTransition, useActionState, useState, useTransition, type FormEvent, type ReactNode } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Modal } from '@/components/modal'
import { formatRinggit } from './earnings-format'
import { deletePastJob, savePastJob, type JobActionState } from './job-actions'

export type PastJob = {
  id: string
  title: string
  job_date: string
  location: string
  client_name: string
  guest_count: number | null
  earnings_rmy: number
}

const COLLAPSED_COUNT = 5
const initialState: JobActionState = {}
const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' })

export function PastJobs({ jobs, today }: { jobs: PastJob[]; today: string }) {
  const [editing, setEditing] = useState<PastJob | 'new' | null>(null)
  const [showAll, setShowAll] = useState(false)
  const close = () => setEditing(null)

  return (
    <section aria-labelledby="past-jobs-title" className="mt-8 glass-panel">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line-soft px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase text-clay">Only you can see these</p>
          <h2 id="past-jobs-title" className="mt-1 text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Past jobs and earnings</h2>
        </div>
        <button type="button" onClick={() => setEditing('new')} className="press inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover"><Plus className="h-4 w-4" /> Add past job</button>
      </div>
      {jobs.length ? (
        <ul className="divide-y divide-line-soft">
          {(showAll ? jobs : jobs.slice(0, COLLAPSED_COUNT)).map((job) => <JobRow key={job.id} job={job} onEdit={() => setEditing(job)} />)}
        </ul>
      ) : <p className="px-5 py-8 text-center text-sm text-quiet">Add jobs you did outside Beyond Tropics to see your full earnings above.</p>}
      {jobs.length > COLLAPSED_COUNT && (
        <button type="button" onClick={() => setShowAll(!showAll)} className="w-full border-t border-line-soft px-5 py-3 text-sm font-medium text-leaf hover:underline">{showAll ? 'Show fewer' : `Show all ${jobs.length} jobs`}</button>
      )}

      <Modal open={editing !== null} onClose={close} eyebrow="Past job" title={editing === 'new' ? 'Add a past job' : 'Edit past job'}>
        <JobForm job={editing === 'new' || editing === null ? undefined : editing} today={today} onSaved={close} />
      </Modal>
    </section>
  )
}

function JobRow({ job, onEdit }: { job: PastJob; onEdit: () => void }) {
  const [error, setError] = useState('')
  const [deleting, startDeleting] = useTransition()

  function remove() {
    if (!window.confirm(`Delete “${job.title}”? This cannot be undone.`)) return
    setError('')
    startDeleting(async () => {
      const result = await deletePastJob(job.id).catch(() => ({ error: 'The job could not be deleted. Try again.' }))
      if (result.error) setError(result.error)
    })
  }

  const details = [
    dateFormat.format(new Date(`${job.job_date}T12:00:00`)),
    job.location,
    job.client_name,
    job.guest_count ? `${job.guest_count} ${job.guest_count === 1 ? 'guest' : 'guests'}` : '',
  ].filter(Boolean).join(' · ')

  return (
    <li className="flex items-center justify-between gap-3 px-5 py-4">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-ink">{job.title}</p>
        <p className="mt-1 text-xs text-quiet">{details}</p>
        {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <span className="mr-2 text-sm font-semibold text-ink">{formatRinggit(Number(job.earnings_rmy))}</span>
        <button type="button" onClick={onEdit} aria-label={`Edit ${job.title}`} className="press grid h-9 w-9 place-items-center rounded-full text-soft hover:bg-inset"><Pencil className="h-4 w-4" /></button>
        <button type="button" onClick={remove} disabled={deleting} aria-label={`Delete ${job.title}`} className="press grid h-9 w-9 place-items-center rounded-full text-danger hover:bg-bad disabled:opacity-50"><Trash2 className="h-4 w-4" /></button>
      </div>
    </li>
  )
}

function JobForm({ job, today, onSaved }: { job?: PastJob; today: string; onSaved: () => void }) {
  const [state, submit, isPending] = useActionState(async (previous: JobActionState, formData: FormData) => {
    const result = await savePastJob(previous, formData)
    if (result.success) onSaved()
    return result
  }, initialState)

  // Submitting by hand keeps what was typed when the server finds a mistake.
  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    startTransition(() => submit(formData))
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      {job && <input type="hidden" name="jobId" value={job.id} />}
      <Field label="What was the job?" wide><input name="title" required minLength={2} maxLength={120} defaultValue={job?.title} placeholder="George Town heritage walk" className={inputClass} /></Field>
      <Field label="Date"><input name="jobDate" type="date" required max={today} defaultValue={job?.job_date} className={inputClass} /></Field>
      <Field label="Earnings (RM)"><input name="earnings" type="number" required min="0" max="1000000" step="0.01" inputMode="decimal" defaultValue={job?.earnings_rmy} className={inputClass} /></Field>
      <Field label="Location (optional)"><input name="location" maxLength={120} defaultValue={job?.location} className={inputClass} /></Field>
      <Field label="Guests (optional)"><input name="guestCount" type="number" min="1" max="500" step="1" defaultValue={job?.guest_count ?? ''} className={inputClass} /></Field>
      <Field label="Client or company (optional)" wide><input name="clientName" maxLength={120} defaultValue={job?.client_name} className={inputClass} /></Field>
      {state.error && <p role="alert" className="text-sm text-danger sm:col-span-2">{state.error}</p>}
      <div className="flex justify-end border-t border-line-soft pt-4 sm:col-span-2">
        <button type="submit" disabled={isPending} className="press h-10 rounded-full bg-brand px-5 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50">{isPending ? 'Saving…' : job ? 'Save changes' : 'Add job'}</button>
      </div>
    </form>
  )
}

function Field({ label, wide = false, children }: { label: string; wide?: boolean; children: ReactNode }) {
  return <label className={`block space-y-1.5 text-xs font-medium text-soft ${wide ? 'sm:col-span-2' : ''}`}><span>{label}</span>{children}</label>
}

const inputClass = 'w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15'
