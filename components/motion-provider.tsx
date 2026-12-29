'use client'

import type { ReactNode } from 'react'
import { LazyMotion, MotionConfig } from 'motion/react'

const loadFeatures = () => import('./motion-features').then((module) => module.default)

/** Loads Motion's animation engine after the page is interactive. Use `m.*`, not `motion.*`. */
export function MotionProvider({ children }: { children: ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user" transition={{ type: 'spring', visualDuration: 0.25, bounce: 0.15 }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  )
}
