import 'server-only'
import { cacheLife, cacheTag } from 'next/cache'
import { sortRates, type GuideRate } from '@/lib/guide-rates'
import type { TrailDay } from '@/lib/trip-types'
import { getPublicSupabase } from '@/lib/supabase/public'

/** Expire this tag whenever a package, its host or its visibility changes. */
export const PACKAGES_TAG = 'packages'
/** Expire this tag when a guide's rates or open dates change. */
export const GUIDES_TAG = 'guides'

export type ItineraryStop = { label?: string; name?: string } | string

export type PackageListing = {
  id: string
  title: string
  description: string | null
  location: string
  base_price_rmy: number
  duration_hours: number
  max_group_size: number
  itinerary_summary: ItineraryStop[]
  cover_image_url: string | null
  is_active: boolean
  kind: 'tour' | 'trail'
  trail_days: TrailDay[]
  muslim_friendly: boolean
  tg_id: string | null
  agency_id: string | null
  guideName: string | null
  averageRating: number
  totalReviews: number
  badgeLanguages: string[]
}

const PACKAGE_COLUMNS = `
  id, title, description, location, base_price_rmy, duration_hours,
  max_group_size, itinerary_summary, cover_image_url, is_active, kind, trail_days, muslim_friendly, tg_id, agency_id
`

type PublicSupabase = NonNullable<ReturnType<typeof getPublicSupabase>>
type RawPackageRow = Omit<PackageListing, 'guideName' | 'averageRating' | 'totalReviews' | 'badgeLanguages'>

/** Adds only fields explicitly exposed by the verified-guide public projection. */
async function withGuideNames(supabase: PublicSupabase, rows: RawPackageRow[]): Promise<PackageListing[]> {
  const guideIds = [...new Set(rows.flatMap((row) => row.tg_id ? [row.tg_id] : []))]
  const agencyIds = [...new Set(rows.flatMap((row) => row.agency_id ? [row.agency_id] : []))]

  const [guidesResult, agenciesResult] = await Promise.all([
    guideIds.length
      ? supabase
        .from('tour_guide_public_details')
        .select('id, full_name, average_rating, total_reviews, badge_languages')
        .in('id', guideIds)
      : Promise.resolve({ data: [] as { id: string; full_name: string | null; average_rating: number; total_reviews: number; badge_languages: string[] }[] }),
    agencyIds.length
      ? supabase.from('tour_agency_public_profiles').select('id, agency_name').in('id', agencyIds)
      : Promise.resolve({ data: [] as { id: string; agency_name: string }[] }),
  ])

  const guideById = new Map((guidesResult.data ?? []).map((guide) => [guide.id, guide]))
  const agencyById = new Map((agenciesResult.data ?? []).map((agency) => [agency.id, agency.agency_name]))

  return rows.map((row) => {
    const guide = row.tg_id ? guideById.get(row.tg_id) : undefined
    return {
      ...row,
      guideName: guide?.full_name ?? (row.agency_id ? agencyById.get(row.agency_id) : null) ?? null,
      averageRating: guide?.average_rating ?? 0,
      totalReviews: guide?.total_reviews ?? 0,
      badgeLanguages: guide?.badge_languages ?? [],
    }
  })
}

/**
 * Every publicly listed package, newest first. The whole catalogue is one
 * cache entry, so the homepage, the filters and the search box all answer
 * from memory. PostgREST returns at most 1,000 rows; move filtering back into
 * SQL before the catalogue gets near that.
 */
async function getCatalogue(): Promise<PackageListing[]> {
  'use cache'
  cacheTag(PACKAGES_TAG)

  const supabase = getPublicSupabase()
  if (!supabase) {
    cacheLife('seconds')
    return []
  }

  const { data, error } = await supabase
    .from('tour_packages')
    .select(PACKAGE_COLUMNS)
    .eq('is_active', true)
    .order('created_at', { ascending: false })

  if (error || !data) {
    // Do not keep an empty catalogue around because of a brief outage.
    cacheLife('seconds')
    return []
  }
  cacheLife('minutes')
  return withGuideNames(supabase, data as unknown as RawPackageRow[])
}

/** The whole catalogue, for the trip planner. */
export const getPackageCatalogue = () => getCatalogue()

/** Trips of several days through villages. */
export async function getTrails(): Promise<PackageListing[]> {
  return (await getCatalogue()).filter((pkg) => pkg.kind === 'trail')
}

/**
 * A package's photo paths, in display order. Read on their own so that tour
 * lists keep working whatever happens to the photos column.
 */
export async function getPackagePhotos(packageId: string): Promise<string[]> {
  'use cache'
  cacheTag(PACKAGES_TAG)
  cacheLife('minutes')
  const supabase = getPublicSupabase()
  if (!supabase) return []
  const { data, error } = await supabase.from('tour_packages').select('photos').eq('id', packageId).maybeSingle()
  return error ? [] : data?.photos ?? []
}

/** Names of guides who are still verified, by id. */
export async function getGuideNames(ids: string[]): Promise<Record<string, string>> {
  'use cache'
  cacheTag(GUIDES_TAG)
  cacheLife('minutes')
  const supabase = getPublicSupabase()
  if (!supabase || !ids.length) return {}
  const { data } = await supabase.from('tour_guide_public_details').select('id, full_name').in('id', ids)
  return Object.fromEntries((data ?? []).map((guide) => [guide.id, guide.full_name ?? 'Local tour guide']))
}

/** The most recently listed active packages. */
export async function getNewestPackages(limit: number): Promise<PackageListing[]> {
  return (await getCatalogue()).slice(0, limit)
}

/** Homepage "Featured tours": the ones an administrator chose, latest choice first. */
export async function getFeaturedPackages(): Promise<PackageListing[]> {
  const [ids, catalogue] = await Promise.all([getFeaturedIds(), getCatalogue()])
  const byId = new Map(catalogue.map((pkg) => [pkg.id, pkg]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}

async function getFeaturedIds(): Promise<string[]> {
  'use cache'
  cacheTag(PACKAGES_TAG)
  const supabase = getPublicSupabase()
  // Row-level security leaves out tours whose last day has passed.
  const result = supabase ? await supabase.from('featured_packages').select('package_id').order('created_at', { ascending: false }).limit(24) : null
  if (!result?.data) {
    cacheLife('seconds')
    return []
  }
  cacheLife('minutes')
  return result.data.map((row) => row.package_id)
}

export async function getAgencyPackages(agencyId: string): Promise<PackageListing[]> {
  return (await getCatalogue()).filter((pkg) => pkg.agency_id === agencyId)
}

/** Newest guests recommending a guide: pictures and a total, nothing that identifies them. */
export async function getGuideRecommendations(supabase: PublicSupabase, guideId: string, limit = 10) {
  const { data, count } = await supabase
    .from('guide_public_recommendations')
    .select('avatar_url', { count: 'exact' })
    .eq('tour_guide_id', guideId)
    .order('created_at', { ascending: false })
    .limit(limit)
  return { avatars: (data ?? []).map((row) => row.avatar_url), total: count ?? 0 }
}

export type PackageFilters = {
  q?: string
  location?: string
  minPrice?: number
  maxPrice?: number
  languages?: string[]
  muslimFriendly?: boolean
}

function includesText(value: string | null, text: string) {
  return value?.toLowerCase().includes(text) ?? false
}

/** Explorer Discovery — filtered active packages. */
export async function getFilteredPackages(filters: PackageFilters): Promise<PackageListing[]> {
  const text = filters.q?.trim().toLowerCase()
  return (await getCatalogue()).filter((pkg) =>
    (!filters.muslimFriendly || pkg.muslim_friendly)
    && (!text || includesText(pkg.title, text) || includesText(pkg.description, text))
    && (!filters.location || pkg.location === filters.location)
    && (filters.minPrice === undefined || pkg.base_price_rmy >= filters.minPrice)
    && (filters.maxPrice === undefined || pkg.base_price_rmy <= filters.maxPrice)
    && (!filters.languages?.length || filters.languages.some((language) => pkg.badgeLanguages.includes(language))))
}

/** Search-box suggestions, matched on title or destination. */
export async function searchPackages(query: string, limit = 6) {
  const text = query.trim().toLowerCase()
  return (await getCatalogue())
    .filter((pkg) => includesText(pkg.title, text) || includesText(pkg.location, text))
    .slice(0, limit)
    .map(({ id, title, location, cover_image_url, base_price_rmy }) => ({ id, title, location, cover_image_url, base_price_rmy }))
}

/** Distinct locations across active packages, for the discovery page's location filter. */
export async function getDistinctLocations(): Promise<string[]> {
  return [...new Set((await getCatalogue()).map((pkg) => pkg.location))].sort()
}

export type FreeGuide = {
  id: string
  name: string
  avatarUrl: string | null
  rating: number
  reviewCount: number
  languages: string[]
  rates: GuideRate[]
  /** Which of the requested dates the guide is free on. */
  dates: string[]
}

/** Verified guides who marked at least one of these dates free. */
export async function getFreeGuides(dates: string[]): Promise<FreeGuide[]> {
  'use cache'
  cacheTag(GUIDES_TAG)
  const supabase = getPublicSupabase()
  if (!supabase) {
    cacheLife('seconds')
    return []
  }

  const { data: slots, error } = await supabase.from('tour_guide_public_availability').select('tour_guide_id, available_date').in('available_date', dates)
  if (error) {
    cacheLife('seconds')
    return []
  }
  cacheLife('minutes')
  const ids = [...new Set(slots.map((slot) => slot.tour_guide_id))]
  if (!ids.length) return []
  const [{ data: guides }, { data: rates }] = await Promise.all([
    supabase.from('tour_guide_public_details').select('id, full_name, avatar_url, average_rating, total_reviews, badge_languages').in('id', ids),
    supabase.from('guide_rates').select('id, tour_guide_id, service, label, price_rmy, unit, note').in('tour_guide_id', ids),
  ])
  return (guides ?? [])
    .map((guide) => ({
      id: guide.id,
      name: guide.full_name ?? 'Local tour guide',
      avatarUrl: guide.avatar_url,
      rating: Number(guide.average_rating),
      reviewCount: guide.total_reviews,
      languages: guide.badge_languages,
      rates: sortRates((rates ?? []).filter((rate) => rate.tour_guide_id === guide.id)),
      dates: slots.filter((slot) => slot.tour_guide_id === guide.id).map((slot) => slot.available_date).sort(),
    }))
    .sort((a, b) => b.rating - a.rating || a.name.localeCompare(b.name))
}
