/** The kinds of post the content system publishes, in the order they are offered. */
export const CONTENT_KINDS = ['article', 'business_review', 'spotlight', 'history', 'travel_tip', 'update'] as const
export type ContentKind = (typeof CONTENT_KINDS)[number]
export type ContentStatus = 'draft' | 'review' | 'published' | 'archived'
export type ContentRole = 'admin' | 'editor' | 'contributor'

/** Labels, and the short word used in the public address (/articles?type=reviews). */
export const KIND_INFO: Record<ContentKind, { label: string; plural: string; param: string; detail: string }> = {
  article: { label: 'Article', plural: 'Articles', param: 'articles', detail: 'Features and longer reads.' },
  business_review: { label: 'Business review', plural: 'Local business reviews', param: 'reviews', detail: 'Cafés, stays, shops and services we have tried.' },
  spotlight: { label: 'Local spotlight', plural: 'Local spotlights', param: 'spotlights', detail: 'The people and places that make a town.' },
  history: { label: 'History', plural: 'History & heritage', param: 'history', detail: 'Stories behind the places you visit.' },
  travel_tip: { label: 'Travel tip', plural: 'Travel tips', param: 'tips', detail: 'Practical advice for getting around.' },
  update: { label: 'Travel update', plural: 'Travel updates', param: 'updates', detail: 'Closures, events, weather and news.' },
}

export const kindFromParam = (param: string | undefined) => CONTENT_KINDS.find((kind) => KIND_INFO[kind].param === param) ?? null

export const STATUS_LABELS: Record<ContentStatus, string> = {
  draft: 'Draft',
  review: 'Waiting for review',
  published: 'Published',
  archived: 'Archived',
}

/** What visitors can read. Writers' account ids are never part of it. */
export type PublicPost = {
  id: string
  kind: ContentKind
  slug: string
  title: string
  excerpt: string
  body: string
  cover_path: string | null
  cover_alt: string
  location: string
  tags: string[]
  byline: string
  published_at: string
  is_featured: boolean
  business_id: string | null
  business_name: string
  business_address: string
  business_url: string
  rating: number | null
  updated_at: string
}

export const PUBLIC_POST_COLUMNS = 'id, kind, slug, title, excerpt, body, cover_path, cover_alt, location, tags, byline, published_at, is_featured, business_id, business_name, business_address, business_url, rating, updated_at'

/** A web address made from a title: "Kopi at Pak Li's!" → "kopi-at-pak-lis". */
export function slugify(text: string) {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '')
}

export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

/** 29 Dec 2026, read in Malaysian time. */
const postDate = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kuala_Lumpur' })
export const formatPostDate = (timestamp: string) => postDate.format(new Date(timestamp))

/** Published with a date that has not come yet. */
export const isScheduled = (status: ContentStatus, publishedAt: string | null) => status === 'published' && publishedAt !== null && new Date(publishedAt).getTime() > Date.now()
