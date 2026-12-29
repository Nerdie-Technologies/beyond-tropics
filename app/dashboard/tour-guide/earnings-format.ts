/** Fixed order and colours: a source keeps its colour whatever the data. */
export const EARNING_SOURCES = [
  { key: 'tours', label: 'Beyond Tropics tours', color: 'var(--chart-1)' },
  { key: 'agency', label: 'Agency jobs', color: 'var(--chart-2)' },
  { key: 'logged', label: 'Jobs you added', color: 'var(--chart-3)' },
] as const

const ringgit = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })
export const formatRinggit = (value: number) => `RM ${ringgit.format(value)}`

const shortMonth = new Intl.DateTimeFormat('en-MY', { month: 'short', timeZone: 'UTC' })
const longMonth = new Intl.DateTimeFormat('en-MY', { month: 'long', year: 'numeric', timeZone: 'UTC' })
export const formatMonth = (key: string, long = false) => (long ? longMonth : shortMonth).format(new Date(`${key}-01T00:00:00Z`))
