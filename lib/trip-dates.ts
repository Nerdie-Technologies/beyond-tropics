/** Date arithmetic on YYYY-MM-DD strings, free of time zones. */
export function addDays(date: string, days: number) {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10)
}

export function datesBetween(start: string, end: string) {
  const dates: string[] = []
  for (let date = start; date <= end; date = addDays(date, 1)) dates.push(date)
  return dates
}

/** This weekend, or what is left of it. */
export function weekendDates(today: string) {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay()
  if (weekday === 0) return [today]
  const saturday = addDays(today, 6 - weekday)
  return [saturday, addDays(saturday, 1)]
}

const longDate = new Intl.DateTimeFormat('en-MY', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
export const formatDay = (date: string) => longDate.format(new Date(`${date}T00:00:00Z`))
export const formatRange = (start: string, end: string) => start === end ? formatDay(start) : `${formatDay(start)} – ${formatDay(end)}`
