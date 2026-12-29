import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { BUSINESS_PHOTOS_BUCKET } from '@/lib/directory'
import type { AdPlacement } from '@/lib/supabase/database.types'
import { getPublicSupabase } from '@/lib/supabase/public'

/** Expire this tag whenever a business, a category, a featured spot or an advert changes. */
export const DIRECTORY_TAG = 'directory'

export type BusinessCategory = { id: string; slug: string; name: string }

export type BusinessListing = {
  id: string
  slug: string
  name: string
  category: BusinessCategory | null
  tagline: string
  description: string
  location: string
  area: string
  address: string
  phone: string
  whatsapp: string
  email: string
  website: string
  instagram: string
  openingHours: string
  priceLevel: number | null
  muslimFriendly: boolean
  logoUrl: string | null
  coverUrl: string | null
  photoUrls: string[]
}

export type DirectoryAd = {
  id: string
  placement: AdPlacement
  title: string
  body: string
  ctaLabel: string
  /** Inside the site for a listed business, otherwise the advertiser's https address. */
  href: string
  external: boolean
  imageUrl: string | null
}

const BUSINESS_COLUMNS = `
  id, slug, name, category_id, tagline, description, location, area, address, phone, whatsapp,
  email, website, instagram, opening_hours, price_level, muslim_friendly, logo_path, cover_path, photos
`

type PublicSupabase = NonNullable<ReturnType<typeof getPublicSupabase>>

function photoUrl(supabase: PublicSupabase, path: string | null) {
  return path ? supabase.storage.from(BUSINESS_PHOTOS_BUCKET).getPublicUrl(path).data.publicUrl : null
}

/** Categories in the order administrators set. */
export async function getBusinessCategories(): Promise<BusinessCategory[]> {
  'use cache'
  cacheTag(DIRECTORY_TAG)
  const supabase = getPublicSupabase()
  const result = supabase ? await supabase.from('business_categories').select('id, slug, name').order('position').order('name') : null
  if (!result?.data) {
    cacheLife('seconds')
    return []
  }
  cacheLife('minutes')
  return result.data
}

/**
 * Every published business, newest first, as one cache entry. Search and the
 * category filter answer from memory. Move filtering into SQL before the
 * directory nears PostgREST's 1,000-row limit.
 */
async function getDirectory(): Promise<BusinessListing[]> {
  'use cache'
  cacheTag(DIRECTORY_TAG)
  const supabase = getPublicSupabase()
  if (!supabase) {
    cacheLife('seconds')
    return []
  }
  const [{ data, error }, categories] = await Promise.all([
    supabase.from('businesses').select(BUSINESS_COLUMNS).eq('is_published', true).order('created_at', { ascending: false }),
    getBusinessCategories(),
  ])
  if (error || !data) {
    cacheLife('seconds')
    return []
  }
  cacheLife('minutes')
  const categoryById = new Map(categories.map((category) => [category.id, category]))
  return data.map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    category: row.category_id ? categoryById.get(row.category_id) ?? null : null,
    tagline: row.tagline,
    description: row.description,
    location: row.location,
    area: row.area,
    address: row.address,
    phone: row.phone,
    whatsapp: row.whatsapp,
    email: row.email,
    website: row.website,
    instagram: row.instagram,
    openingHours: row.opening_hours,
    priceLevel: row.price_level,
    muslimFriendly: row.muslim_friendly,
    logoUrl: photoUrl(supabase, row.logo_path),
    coverUrl: photoUrl(supabase, row.cover_path),
    photoUrls: row.photos.flatMap((path) => photoUrl(supabase, path) ?? []),
  }))
}

export type DirectoryFilters = { q?: string; category?: string; location?: string; muslimFriendly?: boolean }

function matches(business: BusinessListing, text: string) {
  return [business.name, business.tagline, business.description, business.area, business.location, business.category?.name ?? '']
    .some((value) => value.toLowerCase().includes(text))
}

export async function searchBusinesses(filters: DirectoryFilters): Promise<BusinessListing[]> {
  const text = filters.q?.trim().toLowerCase()
  return (await getDirectory()).filter((business) =>
    (!text || matches(business, text))
    && (!filters.category || business.category?.slug === filters.category)
    && (!filters.location || business.location === filters.location)
    && (!filters.muslimFriendly || business.muslimFriendly))
}

export async function getBusinessBySlug(slug: string): Promise<BusinessListing | undefined> {
  return (await getDirectory()).find((business) => business.slug === slug)
}

/** Locations that have at least one published business. */
export async function getDirectoryLocations(): Promise<string[]> {
  return [...new Set((await getDirectory()).map((business) => business.location))].sort()
}

/** Businesses an administrator featured for today, in the order they set. */
export async function getFeaturedBusinesses(): Promise<BusinessListing[]> {
  const [ids, directory] = await Promise.all([getFeaturedBusinessIds(), getDirectory()])
  const byId = new Map(directory.map((business) => [business.id, business]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}

async function getFeaturedBusinessIds(): Promise<string[]> {
  'use cache'
  cacheTag(DIRECTORY_TAG)
  const supabase = getPublicSupabase()
  // Row-level security leaves out spots that have not started or have ended.
  const result = supabase
    ? await supabase.from('featured_businesses').select('business_id').order('position').order('created_at', { ascending: false }).limit(24)
    : null
  if (!result?.data) {
    cacheLife('seconds')
    return []
  }
  cacheLife('minutes')
  return result.data.map((row) => row.business_id)
}

/** Running adverts for one placement, in the order administrators set. */
export async function getDirectoryAds(placement: AdPlacement): Promise<DirectoryAd[]> {
  return (await getAllAds()).filter((ad) => ad.placement === placement)
}

async function getAllAds(): Promise<DirectoryAd[]> {
  'use cache'
  cacheTag(DIRECTORY_TAG)
  const supabase = getPublicSupabase()
  if (!supabase) {
    cacheLife('seconds')
    return []
  }
  // Row-level security leaves out adverts that are paused, not started or over.
  const [{ data, error }, directory] = await Promise.all([
    supabase.from('directory_ads').select('id, placement, title, body, cta_label, business_id, link_url, image_path, position').order('position').limit(60),
    getDirectory(),
  ])
  if (error || !data) {
    cacheLife('seconds')
    return []
  }
  cacheLife('minutes')
  const slugById = new Map(directory.map((business) => [business.id, business.slug]))
  return data.flatMap((row) => {
    const slug = row.business_id ? slugById.get(row.business_id) : undefined
    const href = slug ? `/directory/${slug}` : row.link_url
    if (!href) return []
    return [{
      id: row.id,
      placement: row.placement,
      title: row.title,
      body: row.body,
      ctaLabel: row.cta_label,
      href,
      external: !slug,
      imageUrl: photoUrl(supabase, row.image_path),
    }]
  })
}
