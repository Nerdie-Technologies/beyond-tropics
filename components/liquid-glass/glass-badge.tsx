'use client'

import { type ReactNode } from 'react'

export type GlassBadgeProps = {
  children?: ReactNode
  className?: string
}

export function GlassBadge({ children, className = '' }: GlassBadgeProps) {
  return (
    <span className="inline-flex items-center justify-center rounded-full border border-black/10 bg-white/60 px-2.5 py-0.5 text-xs font-semibold text-neutral-900 backdrop-blur-md shadow-sm data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900 {className}">
      {children}
    </span>
  )
}

export default GlassBadge
