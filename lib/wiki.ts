import type { WikiAudience, WikiCategory, WikiLink, WikiStatus } from '@/lib/supabase/database.types'

export const WIKI_CATEGORIES: WikiCategory[] = ['cultural', 'economic', 'political', 'culinary', 'religion', 'architecture', 'lore', 'directions']

export const CATEGORY_INFO: Record<WikiCategory, { label: string; detail: string }> = {
  cultural: { label: 'Culture', detail: 'Customs, festivals, crafts and everyday life.' },
  economic: { label: 'Economy', detail: 'Trade, industries and how towns made their living.' },
  political: { label: 'Politics', detail: 'Sultanates, colonial rule, independence and government.' },
  culinary: { label: 'Food', detail: 'Dishes, ingredients and where they come from.' },
  religion: { label: 'Religion', detail: 'Faiths, places of worship and visiting them respectfully.' },
  architecture: { label: 'Architecture', detail: 'Shophouses, mosques, temples, palaces and kampung houses.' },
  lore: { label: 'Lore and stories', detail: 'Legends, folk tales and local stories.' },
  directions: { label: 'Getting there', detail: 'How to reach popular places, with maps and videos.' },
}

export const AUDIENCE_LABELS: Record<WikiAudience, string> = {
  general: 'Everyone',
  guides: 'Tour guides only',
}

export const WIKI_STATUS_LABELS: Record<WikiStatus, string> = {
  draft: 'Draft',
  review: 'Waiting for review',
  published: 'Published',
  archived: 'Archived',
}

export const isWikiCategory = (value: string | undefined | null): value is WikiCategory => WIKI_CATEGORIES.includes(value as WikiCategory)

export const MAX_WIKI_LINKS = 12

/** Reads the links stored on an entry, keeping only well-formed https ones. */
export function parseWikiLinks(value: unknown): WikiLink[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return []
    const { label, url, kind } = item as Record<string, unknown>
    if (typeof url !== 'string' || !/^https:\/\/\S+$/.test(url)) return []
    const link: WikiLink = { label: typeof label === 'string' ? label.slice(0, 120) : '', url, kind: kind === 'map' || kind === 'video' ? kind : 'link' }
    return [link]
  }).slice(0, MAX_WIKI_LINKS)
}

/** A privacy-friendly embed address for YouTube and Vimeo links, or null. */
export function videoEmbedUrl(url: string): string | null {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    return null
  }
  const host = parsed.hostname.replace(/^www\.|^m\./, '')
  let id: string | null = null
  if (host === 'youtu.be') id = parsed.pathname.slice(1)
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = parsed.searchParams.get('v') ?? parsed.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1] ?? null
  }
  if (id && /^[\w-]{6,20}$/.test(id)) return `https://www.youtube-nocookie.com/embed/${id}`
  if (host === 'vimeo.com') {
    const vimeo = parsed.pathname.match(/^\/(\d{5,12})/)?.[1]
    if (vimeo) return `https://player.vimeo.com/video/${vimeo}?dnt=1`
  }
  return null
}

/** What visitors and guides read. */
export type WikiEntry = {
  id: string
  slug: string
  category: WikiCategory
  audience: WikiAudience
  title: string
  summary: string
  body: string
  place: string
  state: string
  links: WikiLink[]
  byline: string
  published_at: string | null
  updated_at: string
}

export const WIKI_PUBLIC_COLUMNS = 'id, slug, category, audience, title, summary, body, place, state, links, byline, published_at, updated_at'
