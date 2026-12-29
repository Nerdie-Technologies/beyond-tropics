'use client'

import { useEffect } from 'react'
import { subscribeToTheme } from '@/lib/theme'

/** Keeps open pages in step with the system theme and with other tabs. */
export function ThemeSync() {
  useEffect(() => subscribeToTheme(() => {}), [])
  return null
}
