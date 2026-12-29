import { UserRound } from 'lucide-react'

/**
 * Pictures of guests who recommend a guide. Deliberately not links and without
 * names: guest profiles stay private.
 */
export function RecommendedBy({ avatars, total }: { avatars: (string | null)[]; total: number }) {
  if (total === 0) return <p className="text-sm text-quiet">No recommendations yet.</p>
  const hidden = total - avatars.length
  return (
    <div className="flex flex-wrap items-center gap-4">
      <p className="text-sm font-medium text-ink">Recommended by</p>
      <div role="img" aria-label={`${total} ${total === 1 ? 'guest' : 'guests'}`} className="flex -space-x-2">
        {avatars.map((src, index) => src ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={index} src={src} alt="" loading="lazy" decoding="async" draggable={false} className="h-10 w-10 rounded-full border-2 border-surface bg-inset object-cover" />
        ) : (
          <span key={index} className="grid h-10 w-10 place-items-center rounded-full border-2 border-surface bg-good text-leaf"><UserRound className="h-5 w-5" /></span>
        ))}
        {hidden > 0 && <span className="grid h-10 min-w-10 place-items-center rounded-full border-2 border-surface bg-inset px-2 text-xs font-semibold text-ink">+{hidden}</span>}
      </div>
    </div>
  )
}
