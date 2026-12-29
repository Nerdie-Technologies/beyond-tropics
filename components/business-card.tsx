import Link from 'next/link'
import { MapPin, Store } from 'lucide-react'
import type { BusinessListing } from '@/lib/supabase/directory'
import { PRICE_LEVELS } from '@/lib/directory'

/** A directory listing in a grid or the shared carousel. */
export function BusinessCard({ business, featured = false }: { business: BusinessListing; featured?: boolean }) {
  const price = PRICE_LEVELS.find((level) => level.value === business.priceLevel)
  return (
    <article className="glass-card lift relative flex w-full flex-col overflow-hidden">
      <div className="relative m-1.5 aspect-[4/3] overflow-hidden rounded-[1.4rem] bg-leaf-fill">
        {business.coverUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={business.coverUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          : <span className="grid h-full place-items-center text-white/80"><Store className="h-8 w-8" /></span>}
        {featured && <span className="absolute left-3 top-3 rounded-full bg-forest/90 px-2.5 py-1 text-xs font-medium text-cream">Featured</span>}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start gap-3">
          {business.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={business.logoUrl} alt="" loading="lazy" decoding="async" className="h-10 w-10 shrink-0 rounded-full border border-line bg-surface object-cover" />
          )}
          <div className="min-w-0">
            <h3 className="text-lg font-semibold leading-tight text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>
              <Link href={`/directory/${business.slug}`} className="after:absolute after:inset-0">{business.name}</Link>
            </h3>
            {business.category && <p className="mt-0.5 text-xs font-medium uppercase text-clay">{business.category.name}</p>}
          </div>
        </div>
        {business.tagline && <p className="line-clamp-2 text-sm text-soft">{business.tagline}</p>}
        <p className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-sm text-quiet">
          <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{[business.area, business.location].filter(Boolean).join(', ')}</span>
          {price && <span title={price.detail}>{price.label}</span>}
          {business.muslimFriendly && <span className="text-xs font-medium text-leaf">Muslim-friendly</span>}
        </p>
      </div>
    </article>
  )
}
