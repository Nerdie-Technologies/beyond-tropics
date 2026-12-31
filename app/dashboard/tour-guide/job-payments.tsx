'use client'

import { useState, useTransition, type FormEvent } from 'react'
import { AlertTriangle, Check, CircleDashed, Clock, Pencil } from 'lucide-react'
import { Modal } from '@/components/modal'
import { addDays, daysBetween, DEFAULT_DUE_DAYS, paymentState, type JobPaymentMark, type PaymentJobKind, type PaymentState } from '@/lib/job-payments'
import { formatRinggit } from './earnings-format'
import { clearJobPayment, setJobPayment } from './payment-actions'

/** A tour, agency job or logged job the guide can mark paid or unpaid. */
export type PaymentJob = {
  kind: PaymentJobKind
  id: string
  title: string
  /** The tour date, or the last day of an agency job. */
  date: string
  /** Who pays for the job, such as the agency or client name. */
  payer: string
  detail: string
  amount: number
  /** Whether the agency on the job can see the mark. */
  sharedWithAgency: boolean
  payment: JobPaymentMark | null
}

type Filter = 'open' | 'overdue' | 'paid' | 'all'

const COLLAPSED_COUNT = 6
const dateFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' })
const formatDay = (day: string) => dateFormat.format(new Date(`${day}T12:00:00`))
const STATE_ORDER: Record<PaymentState, number> = { overdue: 0, unpaid: 1, unmarked: 2, paid: 3 }
const KIND_LABEL: Record<PaymentJobKind, string> = { booking: 'Beyond Tropics tour', agency: 'Agency job', logged: 'Job you added' }

export function overduePayments(jobs: PaymentJob[], today: string) {
  return jobs.filter((job) => paymentState(job.payment, today) === 'overdue')
}

export function JobPayments({ jobs, today }: { jobs: PaymentJob[]; today: string }) {
  const [editing, setEditing] = useState<PaymentJob | null>(null)
  const [filter, setFilter] = useState<Filter>('open')
  const [showAll, setShowAll] = useState(false)

  const withState = jobs.map((job) => ({ job, state: paymentState(job.payment, today) }))
  const sum = (states: PaymentState[]) => withState.filter(({ state }) => states.includes(state)).reduce((total, { job }) => total + job.amount, 0)
  const count = (states: PaymentState[]) => withState.filter(({ state }) => states.includes(state)).length
  const shown = withState
    .filter(({ state }) => filter === 'all' || (filter === 'open' ? state !== 'paid' : state === filter))
    .sort((a, b) => STATE_ORDER[a.state] - STATE_ORDER[b.state]
      || (a.state === 'overdue' || a.state === 'unpaid' ? a.job.payment!.due_on.localeCompare(b.job.payment!.due_on) : b.job.date.localeCompare(a.job.date)))
  const filters: { key: Filter; label: string; count: number }[] = [
    { key: 'open', label: 'Not paid yet', count: count(['overdue', 'unpaid', 'unmarked']) },
    { key: 'overdue', label: 'Overdue', count: count(['overdue']) },
    { key: 'paid', label: 'Paid', count: count(['paid']) },
    { key: 'all', label: 'All', count: jobs.length },
  ]

  return (
    <section id="payments" aria-labelledby="payments-title" className="scroll-mt-24 mt-8 glass-panel">
      <div className="border-b border-line-soft px-4 sm:px-6 py-4">
        <p className="type-eyebrow text-clay">Last 12 months and upcoming</p>
        <h2 id="payments-title" className="type-h2 mt-1 text-ink">Getting paid</h2>
        <p className="mt-1 text-sm text-quiet">Mark each job paid or unpaid. Unpaid jobs are due {DEFAULT_DUE_DAYS} days after the job unless you pick another date, and show as overdue after that. On agency jobs, the agency can see your mark.</p>
      </div>

      <dl className="grid grid-cols-2 gap-px border-b border-line-soft bg-line-soft sm:grid-cols-4">
        <Figure label="Received" value={formatRinggit(sum(['paid']))} detail={`${count(['paid'])} paid`} />
        <Figure label="Still owed" value={formatRinggit(sum(['unpaid', 'overdue']))} detail={`${count(['unpaid', 'overdue'])} marked unpaid`} />
        <Figure label="Overdue" value={formatRinggit(sum(['overdue']))} detail={`${count(['overdue'])} past the due date`} tone={count(['overdue']) ? 'text-danger' : undefined} />
        <Figure label="Not marked" value={formatRinggit(sum(['unmarked']))} detail={`${count(['unmarked'])} jobs`} />
      </dl>

      <div role="group" aria-label="Show payments" className="flex flex-wrap gap-2 border-b border-line-soft px-4 sm:px-6 py-3">
        {filters.map(({ key, label, count: total }) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => { setFilter(key); setShowAll(false) }}
            className={`press h-9 rounded-full border px-4 text-xs font-medium ${filter === key ? 'border-leaf bg-good text-leaf' : 'border-line text-body hover:bg-inset'}`}
          >{label} ({total})</button>
        ))}
      </div>

      {shown.length ? (
        <ul className="divide-y divide-line-soft">
          {(showAll ? shown : shown.slice(0, COLLAPSED_COUNT)).map(({ job, state }) => (
            <li key={`${job.kind}-${job.id}`} className="flex flex-wrap items-center justify-between gap-4 px-4 sm:px-6 py-4">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink">{job.title}</p>
                <p className="mt-1 text-xs text-quiet">{[formatDay(job.date), KIND_LABEL[job.kind], job.payer, job.detail].filter(Boolean).join(' · ')}</p>
                <p className="mt-2"><StatusPill job={job} state={state} today={today} /></p>
                {job.payment?.note && <p className="mt-1 text-xs text-quiet">Note: {job.payment.note}</p>}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="text-sm font-semibold text-ink">{formatRinggit(job.amount)}</span>
                {state !== 'paid' && <QuickPaid job={job} />}
                <button type="button" onClick={() => setEditing(job)} aria-label={`Update payment for ${job.title}`} className="press inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-xs font-medium text-body hover:bg-inset"><Pencil className="h-4 w-4" /> Update</button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="px-4 sm:px-6 py-8 text-center text-sm text-quiet">
          {jobs.length ? 'No jobs here.' : 'Confirmed tours, accepted agency jobs and jobs you add will be listed here.'}
        </p>
      )}
      {shown.length > COLLAPSED_COUNT && (
        <button type="button" onClick={() => setShowAll(!showAll)} className="w-full border-t border-line-soft px-4 sm:px-6 py-4 text-sm font-medium text-leaf hover:underline">{showAll ? 'Show fewer' : `Show all ${shown.length} jobs`}</button>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} eyebrow="Payment" title="Has this job been paid?">
        {editing && <PaymentForm key={`${editing.kind}-${editing.id}`} job={editing} today={today} onDone={() => setEditing(null)} />}
      </Modal>
    </section>
  )
}

function Figure({ label, value, detail, tone }: { label: string; value: string; detail: string; tone?: string }) {
  return (
    <div className="bg-surface px-4 sm:px-6 py-4">
      <dt className="type-eyebrow text-clay">{label}</dt>
      <dd className={`mt-1 text-xl font-semibold ${tone ?? 'text-ink'}`}>{value}</dd>
      <dd className="mt-1 text-xs text-quiet">{detail}</dd>
    </div>
  )
}

function StatusPill({ job, state, today }: { job: PaymentJob; state: PaymentState; today: string }) {
  const base = 'inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium'
  if (state === 'paid') return <span className={`${base} bg-good text-leaf`}><Check className="h-3 w-3" /> Paid {formatDay(job.payment!.paid_on!)}</span>
  if (state === 'overdue') {
    const late = daysBetween(job.payment!.due_on, today)
    return <span className={`${base} bg-bad text-danger`}><AlertTriangle className="h-3 w-3" /> Overdue by {late} {late === 1 ? 'day' : 'days'} · was due {formatDay(job.payment!.due_on)}</span>
  }
  if (state === 'unpaid') return <span className={`${base} bg-warn text-amber`}><Clock className="h-3 w-3" /> Unpaid · due {formatDay(job.payment!.due_on)}</span>
  return <span className={`${base} bg-inset text-soft`}><CircleDashed className="h-3 w-3" /> Not marked</span>
}

function QuickPaid({ job }: { job: PaymentJob }) {
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()

  function markPaid() {
    setError('')
    startTransition(async () => {
      const result = await setJobPayment({ kind: job.kind, jobId: job.id, status: 'paid', dueOn: job.payment?.due_on ?? '', paidOn: '', note: job.payment?.note ?? '' })
        .catch(() => ({ error: 'Could not save. Try again.' }))
      if (result.error) setError(result.error)
    })
  }

  return (
    <>
      {error && <span role="alert" className="text-xs text-danger">{error}</span>}
      <button type="button" onClick={markPaid} disabled={pending} aria-label={`Mark ${job.title} paid today`} className="press inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-xs font-medium text-white hover:bg-brand-hover disabled:opacity-50"><Check className="h-4 w-4" /> {pending ? 'Saving…' : 'Paid today'}</button>
    </>
  )
}

function PaymentForm({ job, today, onDone }: { job: PaymentJob; today: string; onDone: () => void }) {
  const [status, setStatus] = useState<'paid' | 'unpaid'>(job.payment?.status ?? 'paid')
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  const defaultDue = job.payment?.due_on ?? addDays(job.date, DEFAULT_DUE_DAYS)

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const field = (name: string) => String(form.get(name) ?? '')
    setError('')
    startTransition(async () => {
      const result = await setJobPayment({ kind: job.kind, jobId: job.id, status, dueOn: field('dueOn'), paidOn: field('paidOn'), note: field('note') })
        .catch(() => ({ error: 'The payment could not be saved. Try again.' }))
      if (result.error) setError(result.error)
      else onDone()
    })
  }

  function onClear() {
    setError('')
    startTransition(async () => {
      const result = await clearJobPayment(job.kind, job.id).catch(() => ({ error: 'The mark could not be removed. Try again.' }))
      if (result.error) setError(result.error)
      else onDone()
    })
  }

  const inputClass = 'w-full rounded-xl border border-line bg-surface px-4 py-2 text-sm text-ink focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15'

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="rounded-xl bg-inset px-4 py-3 text-sm">
        <p className="font-medium text-ink">{job.title}</p>
        <p className="mt-1 text-xs text-quiet">{[formatDay(job.date), job.payer, formatRinggit(job.amount)].filter(Boolean).join(' · ')}</p>
      </div>
      <fieldset className="grid grid-cols-2 gap-2">
        <legend className="sr-only">Payment</legend>
        {(['paid', 'unpaid'] as const).map((value) => (
          <label key={value} className={`press flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full border text-sm font-medium ${status === value ? 'border-leaf bg-good text-leaf' : 'border-line text-body hover:bg-inset'}`}>
            <input type="radio" name="status" value={value} checked={status === value} onChange={() => setStatus(value)} className="sr-only" />
            {value === 'paid' ? 'Paid' : 'Not paid yet'}
          </label>
        ))}
      </fieldset>
      {status === 'paid' ? (
        <label className="block space-y-2 text-xs font-medium text-soft">
          <span>Date you were paid</span>
          <input type="date" name="paidOn" required max={today} defaultValue={job.payment?.paid_on ?? today} className={inputClass} />
        </label>
      ) : (
        <label className="block space-y-2 text-xs font-medium text-soft">
          <span>Payment due by</span>
          <input type="date" name="dueOn" required defaultValue={defaultDue} className={inputClass} />
          <span className="block font-normal text-quiet">After this date the job shows as overdue.</span>
        </label>
      )}
      {status === 'paid' && <input type="hidden" name="dueOn" value={defaultDue} />}
      <label className="block space-y-2 text-xs font-medium text-soft">
        <span>Note (optional)</span>
        <textarea name="note" maxLength={300} rows={2} defaultValue={job.payment?.note ?? ''} placeholder={status === 'paid' ? 'Paid by bank transfer.' : 'Agency said they will pay at the end of the month.'} className={`${inputClass} placeholder:text-faint`} />
      </label>
      <p className="text-xs text-quiet">{job.sharedWithAgency ? 'The agency on this job can see this mark and your note. Nothing is sent to them.' : 'Only you and Beyond Tropics can see this mark.'}</p>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2 border-t border-line-soft pt-4">
        {job.payment && <button type="button" onClick={onClear} disabled={pending} className="press mr-auto h-10 rounded-full px-4 text-sm font-medium text-quiet hover:bg-inset disabled:opacity-50">Remove mark</button>}
        <button type="button" onClick={onDone} className="press h-10 rounded-full border border-line px-4 text-sm font-medium text-body hover:bg-inset">Cancel</button>
        <button type="submit" disabled={pending} className="press h-10 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50">{pending ? 'Saving…' : 'Save'}</button>
      </div>
    </form>
  )
}
