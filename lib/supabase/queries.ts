import { createClient } from '@/lib/supabase/server'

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
  tg_id: string
  guideName: string | null
  averageRating: number
  totalReviews: number
  badgeLanguages: string[]
}

const PACKAGE_COLUMNS = `
  id, title, description, location, base_price_rmy, duration_hours,
  max_group_size, itinerary_summary, cover_image_url, is_active, tg_id,
  tour_guides ( average_rating, total_reviews, badge_languages )
`

type RawPackageRow = Omit<PackageListing, 'guideName' | 'averageRating' | 'totalReviews' | 'badgeLanguages'> & {
  tour_guides: { average_rating: number; total_reviews: number; badge_languages: string[] } | null
}

/** Attaches each package's guide display name via the public-safe view (see 004_public_guide_profiles.sql). */
async function withGuideNames(rows: RawPackageRow[]): Promise<PackageListing[]> {
  const supabase = await createClient()
  const guideIds = [...new Set(rows.map((r) => r.tg_id))]

  const { data: guides } = guideIds.length
    ? await supabase.from('tour_guide_public_profiles').select('id, full_name').in('id', guideIds)
    : { data: [] as { id: string; full_name: string | null }[] }

  const nameById = new Map((guides ?? []).map((g) => [g.id, g.full_name]))

  return rows.map((r) => ({
    ...r,
    guideName: nameById.get(r.tg_id) ?? null,
    averageRating: r.tour_guides?.average_rating ?? 0,
    totalReviews: r.tour_guides?.total_reviews ?? 0,
    badgeLanguages: r.tour_guides?.badge_languages ?? [],
  }))
}

/** Homepage "Featured packages" — most recently listed active packages. */
export async function getFeaturedPackages(limit = 6): Promise<PackageListing[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('tour_packages')
    .select(PACKAGE_COLUMNS)
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error || !data) return []
  return withGuideNames(data as unknown as RawPackageRow[])
}

export type PackageFilters = {
  q?: string
  location?: string
  minPrice?: number
  maxPrice?: number
  languages?: string[]
}

/**
 * Explorer Discovery — filtered active packages. Location/price/text filters
 * run at the database level; the language filter runs in JS after fetch,
 * since it applies to the joined tour_guides row rather than a plain column
 * on tour_packages (see note in app/packages/page.tsx for why).
 */
export async function getFilteredPackages(filters: PackageFilters): Promise<PackageListing[]> {
  const supabase = await createClient()

  let query = supabase.from('tour_packages').select(PACKAGE_COLUMNS).eq('is_active', true)

  if (filters.q) {
    query = query.or(`title.ilike.%${filters.q}%,description.ilike.%${filters.q}%`)
  }
  if (filters.location) {
    query = query.eq('location', filters.location)
  }
  if (filters.minPrice !== undefined) {
    query = query.gte('base_price_rmy', filters.minPrice)
  }
  if (filters.maxPrice !== undefined) {
    query = query.lte('base_price_rmy', filters.maxPrice)
  }

  const { data, error } = await query.order('created_at', { ascending: false })
  if (error || !data) return []

  const packages = await withGuideNames(data as unknown as RawPackageRow[])

  if (filters.languages?.length) {
    return packages.filter((p) => filters.languages!.some((lang) => p.badgeLanguages.includes(lang)))
  }
  return packages
}

/** Distinct locations across active packages, for the discovery page's location filter. */
export async function getDistinctLocations(): Promise<string[]> {
  const supabase = await createClient()
  const { data } = await supabase.from('tour_packages').select('location').eq('is_active', true)
  return [...new Set((data ?? []).map((r) => r.location))].sort()
}
