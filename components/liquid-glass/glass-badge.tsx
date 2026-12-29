import type { ReactNode } from 'react'

export type GlassBadgeProps = { children?: ReactNode; className?: string }

export function GlassBadge({ children, className = '' }: GlassBadgeProps) {
  return (
    <span className={`glass-button inline-flex items-center justify-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${className}`}>
      {children}
    </span>
  )
}
