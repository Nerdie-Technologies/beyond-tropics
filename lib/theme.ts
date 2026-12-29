export const THEMES = ['light', 'dark', 'system'] as const
export type Theme = (typeof THEMES)[number]

const STORAGE_KEY = 'theme'
const CHANGE_EVENT = 'themechange'

/** Runs in <head> before the first paint, so a saved theme never flashes. */
export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("${STORAGE_KEY}")}catch(e){}if(t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")})()`

export function readTheme(): Theme {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved === 'light' || saved === 'dark' ? saved : 'system'
  } catch {
    return 'system'
  }
}

export function applyTheme(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches)
  document.documentElement.classList.toggle('dark', dark)
}

export function saveTheme(theme: Theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Private browsing can refuse storage; the theme still applies to this page.
  }
  applyTheme(theme)
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/** Follows the operating system, other tabs and the settings page. */
export function subscribeToTheme(onChange: () => void) {
  const system = matchMedia('(prefers-color-scheme: dark)')
  const update = () => {
    applyTheme(readTheme())
    onChange()
  }
  system.addEventListener('change', update)
  window.addEventListener('storage', update)
  window.addEventListener(CHANGE_EVENT, onChange)
  return () => {
    system.removeEventListener('change', update)
    window.removeEventListener('storage', update)
    window.removeEventListener(CHANGE_EVENT, onChange)
  }
}
