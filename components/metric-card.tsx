import { ArrowRight } from 'lucide-react'

/** A figure that jumps to the list or tool behind it on the same page. */
export function MetricCard({ label, value, detail, href }: { label: string; value: string | number; detail: string; href: `#${string}` }) {
  return (
    // A plain anchor scrolls again even when the address already has this hash.
    <a href={href} className="glass-panel lift group block p-5">
      <span className="flex items-center justify-between gap-2 text-xs font-semibold uppercase text-clay">{label}<ArrowRight aria-hidden="true" className="h-4 w-4 text-faint group-hover:text-leaf" /></span>
      <span className="mt-1 block text-2xl font-semibold text-ink">{value}</span>
      <span className="mt-1 block text-xs text-quiet">{detail}</span>
    </a>
  )
}
