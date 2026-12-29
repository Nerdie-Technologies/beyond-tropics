import type { ComponentProps } from 'react'

export type GlassCardProps = ComponentProps<'div'>

/** A resting glass surface. Server-rendered: it ships no JavaScript. */
export function GlassCard({ className = '', ...rest }: GlassCardProps) {
  return <div className={`glass-card text-body ${className}`} {...rest} />
}
