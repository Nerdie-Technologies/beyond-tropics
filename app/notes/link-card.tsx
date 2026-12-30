import { ExternalLink } from 'lucide-react'

/** A saved link with the title, description and picture read from its page. */
export function LinkCard({ url, title, description, image, site, compact = false }: { url: string; title: string; description: string; image: string | null; site: string; compact?: boolean }) {
  let host = site
  try { host = site || new URL(url).hostname.replace(/^www\./, '') } catch { host = site }
  return (
    <a href={url} target="_blank" rel="noopener noreferrer nofollow" className="flex overflow-hidden rounded-2xl border border-line bg-surface hover:border-leaf">
      {image && <span className={`shrink-0 bg-inset ${compact ? 'w-24' : 'w-32 sm:w-40'}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
      </span>}
      <span className="min-w-0 flex-1 p-3">
        <span className="flex items-center gap-1 text-xs text-quiet"><ExternalLink className="h-3 w-3" /> <span className="truncate">{host}</span></span>
        <span className="mt-1 line-clamp-2 block text-sm font-medium text-ink">{title || url}</span>
        {description && !compact && <span className="mt-1 line-clamp-2 block text-xs text-soft">{description}</span>}
      </span>
    </a>
  )
}
