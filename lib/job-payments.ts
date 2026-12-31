/** Whether a guide has been paid for a job, as the guide marked it. */
export type JobPaymentMark = {
  status: 'paid' | 'unpaid'
  due_on: string
  paid_on: string | null
  note: string
}

export type PaymentJobKind = 'booking' | 'agency' | 'logged'

/** Paid, unpaid, unpaid past its due date, or not marked yet. */
export type PaymentState = 'paid' | 'unpaid' | 'overdue' | 'unmarked'

/** Days after a job that payment is due, unless the guide picks another date. */
export const DEFAULT_DUE_DAYS = 14

/** `day` plus `days`, as YYYY-MM-DD. */
export function addDays(day: string, days: number) {
  const date = new Date(`${day}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** Whole days from `from` to `to`. */
export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

export function paymentState(mark: JobPaymentMark | null, today: string): PaymentState {
  if (!mark) return 'unmarked'
  if (mark.status === 'paid') return 'paid'
  return mark.due_on < today ? 'overdue' : 'unpaid'
}
