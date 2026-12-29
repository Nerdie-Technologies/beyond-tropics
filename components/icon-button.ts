/** `dark` for the green workspace headers, `light` for the public site header. */
export type HeaderTone = 'light' | 'dark'

export function iconButtonClass(tone: HeaderTone) {
  return `press relative grid h-10 w-10 place-items-center rounded-full ${tone === 'dark' ? 'text-cream hover:bg-white/10' : 'text-ink hover:bg-ink/10'}`
}
