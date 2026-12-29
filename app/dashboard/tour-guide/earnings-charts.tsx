'use client'

import { Bar, BarChart, BarStack, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from 'recharts'
import type { MonthlyEarnings } from '@/lib/guide-analytics'
import { EARNING_SOURCES, formatMonth, formatRinggit } from './earnings-format'

const axisTick = { fill: 'var(--bt-quiet)', fontSize: 12 }
const compact = new Intl.NumberFormat('en-MY', { notation: 'compact', maximumFractionDigits: 1 })

/** Round-numbered axis steps (1, 2, 2.5 or 5 times a power of ten). */
function niceTicks(highest: number) {
  const rough = Math.max(highest, 1) / 4
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((candidate) => candidate >= rough) ?? 10 * power
  return Array.from({ length: Math.ceil(highest / step) + 1 }, (_, index) => index * step)
}

export default function EarningsCharts({ months }: { months: MonthlyEarnings[] }) {
  const highest = Math.max(...months.map((month) => month.tours + month.agency + month.logged))
  const ticks = niceTicks(highest)
  const formatAxis = (value: number) => ticks[ticks.length - 1] >= 10_000 ? compact.format(value) : value.toLocaleString('en-MY')
  return (
    <div className="grid gap-8 lg:grid-cols-[1.6fr_1fr]">
      <figure className="min-w-0">
        <figcaption className="text-sm font-medium text-ink">Earnings by month (RM)</figcaption>
        <div className="mt-3 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={months} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--bt-line-soft)" />
              <XAxis dataKey="key" tickFormatter={(key: string) => formatMonth(key)} tick={axisTick} tickLine={false} axisLine={{ stroke: 'var(--bt-line)' }} minTickGap={8} />
              <YAxis ticks={ticks} domain={[0, ticks[ticks.length - 1]]} tickFormatter={formatAxis} tick={axisTick} tickLine={false} axisLine={false} width={48} />
              <Tooltip cursor={{ fill: 'var(--bt-ink)', opacity: 0.06 }} content={EarningsTooltip} />
              <Legend iconType="square" iconSize={10} itemSorter={null} formatter={(label) => <span className="text-xs text-soft">{label}</span>} />
              <BarStack radius={[4, 4, 0, 0]}>
                {EARNING_SOURCES.map(({ key, label, color }) => (
                  <Bar key={key} dataKey={key} name={label} fill={color} stroke="var(--bt-surface)" strokeWidth={2} maxBarSize={24} isAnimationActive={false} />
                ))}
              </BarStack>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </figure>

      <figure className="min-w-0">
        <figcaption className="text-sm font-medium text-ink">Jobs done by month</figcaption>
        <div className="mt-3 h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={months} margin={{ top: 8, right: 4, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--bt-line-soft)" />
              <XAxis dataKey="key" tickFormatter={(key: string) => formatMonth(key)} tick={axisTick} tickLine={false} axisLine={{ stroke: 'var(--bt-line)' }} minTickGap={8} />
              <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={32} />
              <Tooltip cursor={{ fill: 'var(--bt-ink)', opacity: 0.06 }} content={JobsTooltip} />
              <Bar dataKey="jobs" name="Jobs" fill="var(--chart-1)" radius={[4, 4, 0, 0]} maxBarSize={20} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </figure>
    </div>
  )
}

function EarningsTooltip({ active, payload }: TooltipContentProps) {
  const month: MonthlyEarnings | undefined = payload?.[0]?.payload
  if (!active || !month) return null
  return (
    <TooltipBox title={formatMonth(month.key, true)}>
      <p className="mt-1 text-base font-semibold text-ink">{formatRinggit(month.tours + month.agency + month.logged)}</p>
      {EARNING_SOURCES.map(({ key, label, color }) => (
        <p key={key} className="mt-1 flex items-center gap-2 text-xs">
          <span aria-hidden="true" className="h-0.5 w-3" style={{ backgroundColor: color }} />
          <span className="font-medium text-ink">{formatRinggit(month[key])}</span>
          <span className="text-quiet">{label}</span>
        </p>
      ))}
    </TooltipBox>
  )
}

function JobsTooltip({ active, payload }: TooltipContentProps) {
  const month: MonthlyEarnings | undefined = payload?.[0]?.payload
  if (!active || !month) return null
  return (
    <TooltipBox title={formatMonth(month.key, true)}>
      <p className="mt-1 text-base font-semibold text-ink">{month.jobs} {month.jobs === 1 ? 'job' : 'jobs'}</p>
    </TooltipBox>
  )
}

function TooltipBox({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-3 py-2 shadow-lg">
      <p className="text-xs text-quiet">{title}</p>
      {children}
    </div>
  )
}
