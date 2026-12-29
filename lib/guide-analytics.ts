export type EarningEntry = { date: string; amount: number }

export type MonthlyEarnings = {
  /** YYYY-MM */
  key: string
  tours: number
  agency: number
  logged: number
  jobs: number
}

/** Today's date in Malaysia, where every tour takes place. */
export function malaysiaToday() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kuala_Lumpur' }).format(new Date())
}

/** The first day of the month `count - 1` months before `today`. */
export function firstMonthStart(today: string, count = 12) {
  const [year, month] = today.split('-').map(Number)
  return new Date(Date.UTC(year, month - count, 1)).toISOString().slice(0, 10)
}

export function buildMonthlyEarnings(
  today: string,
  sources: { tours: EarningEntry[]; agency: EarningEntry[]; logged: EarningEntry[] },
  count = 12,
): MonthlyEarnings[] {
  const [startYear, startMonth] = firstMonthStart(today, count).split('-').map(Number)
  const months = Array.from({ length: count }, (_, index): MonthlyEarnings => ({
    key: new Date(Date.UTC(startYear, startMonth - 1 + index, 1)).toISOString().slice(0, 7),
    tours: 0,
    agency: 0,
    logged: 0,
    jobs: 0,
  }))
  const byKey = new Map(months.map((month) => [month.key, month]))
  for (const source of ['tours', 'agency', 'logged'] as const) {
    for (const { date, amount } of sources[source]) {
      const month = byKey.get(date.slice(0, 7))
      if (!month || date > today) continue
      month[source] += amount
      month.jobs += 1
    }
  }
  return months
}
