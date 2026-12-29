'use client'

import dynamic from 'next/dynamic'
import type { MonthlyEarnings } from '@/lib/guide-analytics'
import { EARNING_SOURCES, formatMonth, formatRinggit } from './earnings-format'

// Recharts is only needed here, so it loads after the rest of the dashboard.
const EarningsCharts = dynamic(() => import('./earnings-charts'), {
  ssr: false,
  loading: () => <div role="status" aria-label="Loading charts" className="skeleton h-80" />,
})

export function EarningsAnalytics({ months }: { months: MonthlyEarnings[] }) {
  const total = months.reduce((sum, month) => sum + month.tours + month.agency + month.logged, 0)
  const jobs = months.reduce((sum, month) => sum + month.jobs, 0)

  return (
    <section aria-labelledby="analytics-title" className="mt-8 glass-panel">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line-soft px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase text-clay">Last 12 months</p>
          <h2 id="analytics-title" className="mt-1 text-xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Earnings</h2>
        </div>
        <p className="text-sm text-quiet"><span className="text-lg font-semibold text-ink">{formatRinggit(total)}</span> from {jobs} {jobs === 1 ? 'job' : 'jobs'}</p>
      </div>
      {jobs === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-quiet">Tours you mark complete, finished agency jobs and past jobs you add will be charted here.</p>
      ) : (
        <div className="px-5 py-5">
          <EarningsCharts months={months} />
          <details className="mt-5 text-sm">
            <summary className="cursor-pointer font-medium text-leaf">Show as a table</summary>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[36rem] text-left tabular-nums">
                <thead className="text-xs text-quiet">
                  <tr>
                    <th scope="col" className="py-2 pr-3 font-medium">Month</th>
                    {EARNING_SOURCES.map(({ key, label }) => <th key={key} scope="col" className="py-2 pr-3 text-right font-medium">{label}</th>)}
                    <th scope="col" className="py-2 text-right font-medium">Jobs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {months.map((month) => (
                    <tr key={month.key}>
                      <th scope="row" className="py-2 pr-3 font-medium text-ink">{formatMonth(month.key, true)}</th>
                      {EARNING_SOURCES.map(({ key }) => <td key={key} className="py-2 pr-3 text-right">{formatRinggit(month[key])}</td>)}
                      <td className="py-2 text-right">{month.jobs}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <p className="mt-4 text-xs text-quiet">Counts tours you marked complete, and accepted agency jobs once their date has passed, at the agreed price.</p>
        </div>
      )}
    </section>
  )
}
