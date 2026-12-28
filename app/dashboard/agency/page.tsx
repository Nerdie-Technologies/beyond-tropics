import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { AgencyDashboard, type GuideOption, type GuideRequestRow } from './agency-dashboard'
import type { PackageItem } from '../tour-guide/tour-guide-dashboard'

export const instant = false

export default async function AgencyDashboardPage() {
  await connection()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=%2Fdashboard%2Fagency')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()
  if (profile?.role !== 'agency') redirect('/onboarding')

  const { data: agency } = await supabase
    .from('agencies')
    .select('agency_name, registration_number, company_bio, application_status')
    .eq('id', user.id)
    .maybeSingle()
  if (!agency) redirect('/onboarding/agency')

  const [packagesResult, guidesResult, requestsResult, reviewsResult] = await Promise.all([
    supabase
      .from('tour_packages')
      .select('id, title, description, location, base_price_rmy, duration_hours, max_group_size, itinerary_summary, cover_image_url, is_active, created_at')
      .eq('agency_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('tour_guide_public_details')
      .select('id, full_name, avatar_url, average_rating, total_reviews, badge_languages')
      .order('full_name', { ascending: true })
      .limit(40),
    supabase
      .from('agency_guide_requests')
      .select('id, tour_guide_id, package_id, start_date, end_date, guest_count, message, offered_rate_rmy, status, created_at')
      .eq('agency_id', user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('reviews')
      .select('id, rating, comment, created_at')
      .eq('reviewee_id', user.id)
      .order('created_at', { ascending: false })
      .limit(6),
  ])

  const guideIds = (guidesResult.data ?? []).map((guide) => guide.id)
  const { data: guidePackages } = guideIds.length
    ? await supabase
        .from('tour_packages')
        .select('id, tg_id, title')
        .eq('is_active', true)
        .in('tg_id', guideIds)
    : { data: [] as { id: string; tg_id: string | null; title: string }[] }

  const packages: PackageItem[] = (packagesResult.data ?? []).map((pkg) => ({
    ...pkg,
    itinerary: (() => {
      if (!Array.isArray(pkg.itinerary_summary)) return []
      return pkg.itinerary_summary
        .map((stop: { name?: string; label?: string } | string) => typeof stop === 'string' ? stop : stop.name ?? stop.label ?? '')
        .filter(Boolean)
    })(),
  }))
  const guideOptions: GuideOption[] = (guidesResult.data ?? []).map((guide) => ({
    id: guide.id,
    name: guide.full_name ?? 'Local tour guide',
    avatarUrl: guide.avatar_url,
    rating: Number(guide.average_rating),
    reviewCount: guide.total_reviews,
    languages: guide.badge_languages,
    packages: (guidePackages ?? [])
      .filter((pkg) => pkg.tg_id === guide.id)
      .map((pkg) => ({ id: pkg.id, title: pkg.title })),
  }))
  const guideById = new Map(guideOptions.map((guide) => [guide.id, guide.name]))
  const packageById = new Map([
    ...packages.map((pkg) => [pkg.id, pkg.title] as const),
    ...(guidePackages ?? []).map((pkg) => [pkg.id, pkg.title] as const),
  ])
  const requests: GuideRequestRow[] = (requestsResult.data ?? []).map((request) => ({
    ...request,
    guideName: guideById.get(request.tour_guide_id) ?? 'Tour guide',
    packageTitle: request.package_id ? packageById.get(request.package_id) ?? 'Selected package' : null,
  }))

  const publishedPackages = packages.filter((pkg) => pkg.is_active).length
  const pendingRequests = requests.filter((request) => request.status === 'pending').length

  return (
    <AgencyDashboard
      agency={{
        id: user.id,
        name: agency.agency_name,
        applicationStatus: agency.application_status,
      }}
      packages={packages}
      guides={guideOptions}
      requests={requests}
      reviews={reviewsResult.data ?? []}
      publishedPackages={publishedPackages}
      pendingRequests={pendingRequests}
    />
  )
}
