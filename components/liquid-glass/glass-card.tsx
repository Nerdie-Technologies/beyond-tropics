'use client'

import { type CSSProperties, type HTMLAttributes, type ReactNode } from 'react'
import { useGlassSurface, type GlassSurface, DEFAULT_SURFACE } from './glass-surface'

export type GlassCardMaterial = 'clear' | 'tinted'

export type GlassCardProps = {
  children?: ReactNode
  material?: GlassCardMaterial
  surface?: GlassSurface | 'clear'
  tintAmount?: 'clear' | 'default' | 'tinted' | number
  tintColor?: string
  adaptive?: boolean
  tint?: number
  blur?: number
  live?: boolean
  className?: string
} & Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'className'>

const AMOUNT = { clear: 0, default: 0.5, tinted: 1 }
const TINT = 0.85
const BLUR = 3

export function GlassCard({
  children,
  material = 'clear',
  surface: ownSurface,
  tintAmount = 'default',
  tintColor,
  adaptive = true,
  tint,
  blur: ownBlur,
  live = false,
  className = '',
  style,
  ...rest
}: GlassCardProps) {
  const around = useGlassSurface(ownSurface === 'clear' ? undefined : ownSurface)
  const surface = ownSurface === 'clear' ? ownSurface : around
  const made = { amount: typeof tintAmount === 'number' ? tintAmount : AMOUNT[tintAmount], color: tintColor, adaptive }
  const blur = ownBlur ?? BLUR

  const corners = /(^|\s)!?rounded-/.test(className) ? '' : 'rounded-[28px]'

  const look: CSSProperties & Record<string, string> = {
    '--glass-card-tint': `${Math.min(1, Math.max(0, tint ?? TINT)) * 100}%`,
    '--glass-card-blur': `${Math.max(0, blur)}px`,
  }

  const fallbackClear =
    'border border-transparent bg-white/60 text-neutral-900 backdrop-blur-md backdrop-saturate-150 data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900'

  return (
    <div
      data-glass-host=""
      className={`${corners} ${material === 'clear' ? fallbackClear : ''} ${className}`}
      style={{ ...look, ...style }}
      {...rest}
    >
      {children}
    </div>
  )
}

export default GlassCard
