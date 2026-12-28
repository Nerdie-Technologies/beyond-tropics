'use client'

import { clsx, type ClassValue } from 'clsx'

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs)
}

export function MetricCard({
  label,
  value,
  detail,
  points,
}: {
  label: string
  value: string | number
  detail: string
  points?: number[]
}) {
  const max = points?.length ? Math.max(...points) : 1
  const min = points?.length ? Math.min(...points) : 0
  const range = max - min || 1

  return (
    <section className="border border-[#CFCFC4]/60 bg-white/60 backdrop-blur-md rounded-xl p-5">
      <div className="flex items-end justify-between gap-3 mb-3">
        <div>
          <p className="text-xs font-semibold uppercase text-[#A25D49]">{label}</p>
          <p className="mt-1 text-2xl font-semibold text-[#193B2B]">{value}</p>
          <p className="mt-1 text-xs text-[#737B72]">{detail}</p>
        </div>
      </div>
      {points && points.length > 1 && (
        <div className="h-24 w-full flex items-end gap-1">
          {points.map((p, i) => {
            const height = ((p - min) / range) * 100
            return (
              <div
                key={i}
                className="flex-1 bg-[#163A2E]/10 rounded-t-sm transition-all duration-300"
                style={{ height: `${Math.max(height, 15)}%` }}
                title={`${label}: ${p}`}
              />
            )
          })}
        </div>
      )}
    </section>
  )
}
