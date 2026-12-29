'use client'

import { useSyncExternalStore } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import * as m from 'motion/react-m'
import { readTheme, saveTheme, subscribeToTheme, THEMES, type Theme } from '@/lib/theme'

const OPTIONS: Record<Theme, { label: string; icon: typeof Sun }> = {
  light: { label: 'Light', icon: Sun },
  dark: { label: 'Dark', icon: Moon },
  system: { label: 'System', icon: Monitor },
}

export function AppearanceSettings() {
  // The server cannot know the saved theme, so nothing is selected until hydration.
  const theme = useSyncExternalStore<Theme | null>(subscribeToTheme, readTheme, () => null)

  return (
    <fieldset>
      <legend className="sr-only">Theme</legend>
      <div className="relative grid grid-cols-3 rounded-full bg-inset p-1">
        {theme && (
          <m.span
            aria-hidden="true"
            initial={false}
            animate={{ x: `${THEMES.indexOf(theme) * 100}%` }}
            className="glass-button absolute inset-y-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-full"
          />
        )}
        {THEMES.map((value) => {
          const { label, icon: Icon } = OPTIONS[value]
          return (
            <label key={value} className={`relative flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full text-sm font-medium has-focus-visible:ring-2 has-focus-visible:ring-leaf ${theme === value ? 'text-ink' : 'text-quiet hover:text-ink'}`}>
              <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => saveTheme(value)} className="sr-only" />
              <Icon className="h-4 w-4" /> {label}
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
