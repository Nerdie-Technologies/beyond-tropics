import { AlertTriangle, Clock } from 'lucide-react'

/** A job of this agency's that the guide on it marked as not paid yet. */
export type AgencyUnpaidJob = {
  id: string
  guideName: string
  jobTitle: string
  jobDate: string
  amount: number
  dueOn: string
  note: string
  isAgencyJob: boolean
}

const dateFormat = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', year: 'numeric' })
const formatDay = (day: string) => dateFormat.format(new Date(`${day}T12:00:00`))
const ringgit = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })
const daysLate = (due: string, today: string) => Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${due}T00:00:00Z`)) / 86_400_000)

/** Read only: guides set these marks; nothing here is sent to anyone. */
export function GuidePaymentsPanel({ jobs, today }: { jobs: AgencyUnpaidJob[]; today: string }) {
  if (!jobs.length) return null
  const overdue = jobs.filter((job) => job.dueOn < today)
  const total = jobs.reduce((sum, job) => sum + job.amount, 0)

  return (
    <section id="guide-payments" aria-labelledby="guide-payments-title" className="scroll-mt-24 mt-8 glass-panel">
      <div className="border-b border-line-soft px-4 sm:px-6 py-4">
        <p className="type-eyebrow text-clay">Payments to guides</p>
        <h2 id="guide-payments-title" className="type-h2 mt-1 text-ink">Jobs guides marked unpaid</h2>
        <p className="mt-1 text-sm text-quiet">
          {jobs.length === 1 ? 'One job' : `${jobs.length} jobs`} for RM {ringgit.format(total)}{overdue.length ? `, ${overdue.length} past the due date` : ''}. Guides mark their own jobs paid or unpaid; once you have paid, the guide can mark the job paid.
        </p>
      </div>
      <ul className="divide-y divide-line-soft">
        {jobs.map((job) => {
          const late = daysLate(job.dueOn, today)
          return (
            <li key={job.id} className="flex flex-col justify-between gap-2 px-4 sm:px-6 py-4 sm:flex-row sm:items-start">
              <div className="min-w-0 text-xs text-quiet">
                <p className="text-sm font-medium text-ink">{job.jobTitle}</p>
                <p className="mt-1">{job.guideName} · {job.isAgencyJob ? 'Agency job' : 'Guest booking'} on {formatDay(job.jobDate)}</p>
                <p className="mt-2">
                  {late > 0
                    ? <span className="inline-flex items-center gap-1 rounded-full bg-bad px-2 py-1 font-medium text-danger"><AlertTriangle className="h-3 w-3" /> Overdue by {late} {late === 1 ? 'day' : 'days'} · was due {formatDay(job.dueOn)}</span>
                    : <span className="inline-flex items-center gap-1 rounded-full bg-warn px-2 py-1 font-medium text-amber"><Clock className="h-3 w-3" /> Due {formatDay(job.dueOn)}</span>}
                </p>
                {job.note && <p className="mt-1 text-soft">Guide’s note: {job.note}</p>}
              </div>
              <span className="shrink-0 text-sm font-semibold text-ink">RM {ringgit.format(job.amount)}</span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
