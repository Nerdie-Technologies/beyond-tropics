export type Certification = {
  id: string
  name: string
  issuer: string
  reference_number: string
  issued_on: string | null
  expires_on: string | null
  remind_days_before: number
  notes: string
  created_at: string
}

/** Lead times offered for the first reminder, in days. */
export const REMIND_OPTIONS = [7, 14, 30, 60, 90, 180] as const
export const DEFAULT_REMIND_DAYS = 60
/** A second reminder always appears in the last week. */
export const FINAL_WEEK_DAYS = 7

export type CertificationStage = 'none' | 'valid' | 'due' | 'final_week' | 'expired'

const dayMs = 86_400_000
const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / dayMs

/** Whole days from `today` to `day`; negative once it has passed. Both are YYYY-MM-DD. */
export function daysUntil(day: string, today: string) {
  return Math.round(dayNumber(day) - dayNumber(today))
}

/** Adds days to a YYYY-MM-DD date. */
export function addDays(day: string, days: number) {
  return new Date((dayNumber(day) + days) * dayMs).toISOString().slice(0, 10)
}

export function certificationStage(cert: Pick<Certification, 'expires_on' | 'remind_days_before'>, today: string): CertificationStage {
  if (!cert.expires_on) return 'none'
  const left = daysUntil(cert.expires_on, today)
  if (left < 0) return 'expired'
  if (left <= FINAL_WEEK_DAYS) return 'final_week'
  if (left <= cert.remind_days_before) return 'due'
  return 'valid'
}

/** "expires today", "expires in 5 days", "expired 3 days ago". */
export function expiryPhrase(expiresOn: string, today: string) {
  const left = daysUntil(expiresOn, today)
  if (left === 0) return 'expires today'
  if (left === 1) return 'expires tomorrow'
  if (left > 1) return `expires in ${left} days`
  if (left === -1) return 'expired yesterday'
  return `expired ${-left} days ago`
}

/** Expired first, then the soonest to expire, then those with no expiry. */
export function sortCertifications<T extends Pick<Certification, 'expires_on' | 'name'>>(certs: T[]) {
  return [...certs].sort((a, b) => {
    if (a.expires_on && b.expires_on) return a.expires_on.localeCompare(b.expires_on) || a.name.localeCompare(b.name)
    if (a.expires_on) return -1
    if (b.expires_on) return 1
    return a.name.localeCompare(b.name)
  })
}
