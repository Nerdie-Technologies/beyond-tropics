import Link from 'next/link'
import type { DirectoryAd } from '@/lib/supabase/directory'

/** An advert, always labelled as one. Outside links are marked sponsored for search engines. */
export function DirectoryAdCard({ ad, wide = false }: { ad: DirectoryAd; wide?: boolean }) {
  const linkProps = ad.external ? { target: '_blank', rel: 'sponsored noopener noreferrer' } : {}
  return (
    <aside aria-label={`Advert: ${ad.title}`} className={`glass-card relative flex w-full overflow-hidden ${wide ? 'flex-col sm:flex-row' : 'flex-col'}`}>
      {ad.imageUrl && (
        <div className={`m-1.5 overflow-hidden rounded-[1.4rem] bg-inset ${wide ? 'aspect-[3/1] sm:aspect-auto sm:w-2/5' : 'aspect-[4/3]'}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={ad.imageUrl} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
        </div>
      )}
      <div className="flex flex-1 flex-col gap-2 p-4">
        <p className="text-[0.7rem] font-semibold uppercase tracking-wide text-faint">Ad</p>
        <p className="text-lg font-semibold leading-tight text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{ad.title}</p>
        {ad.body && <p className="text-sm text-soft">{ad.body}</p>}
        <Link href={ad.href} {...linkProps} className="mt-auto inline-flex w-fit items-center rounded-full border border-leaf/40 px-4 py-1.5 text-sm font-medium text-leaf after:absolute after:inset-0 hover:bg-good">
          {ad.ctaLabel}
        </Link>
      </div>
    </aside>
  )
}
