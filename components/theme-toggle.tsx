'use client'

import { Moon, Sun } from 'lucide-react'
import { iconButtonClass, type HeaderTone } from '@/components/icon-button'
import { saveTheme } from '@/lib/theme'

/** One-tap light/dark switch for visitors without an account. Both icons are
 * rendered and CSS picks one, so the button is right before hydration. */
export function ThemeToggle({ tone }: { tone: HeaderTone }) {
  return (
    <button
      type="button"
      aria-label="Switch between light and dark mode"
      title="Switch between light and dark mode"
      onClick={() => saveTheme(document.documentElement.classList.contains('dark') ? 'light' : 'dark')}
      className={iconButtonClass(tone)}
    >
      <Moon className="h-5 w-5 dark:hidden" />
      <Sun className="hidden h-5 w-5 dark:block" />
    </button>
  )
}
