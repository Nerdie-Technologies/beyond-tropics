import { AppHeader } from '@/components/app-header'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { getSupabase, getViewer, getViewerProfile } from '@/lib/supabase/session'
import { getFeaturedPackages } from '@/lib/supabase/queries'
import { ExplorerDashboard } from './explorer-dashboard'

export default async function ExplorerDashboardPage() {
  await connection()
  const [supabase, user] = await Promise.all([getSupabase(), getViewer()])
  if (!user) redirect('/auth/login?next=%2Fdashboard%2Fexplorer')

  const [profile, { data: explorer }, packages, guidesResult, recommendedResult, bookedResult] = await Promise.all([
    getViewerProfile(),
    supabase
      .from('explorers')
      .select('age, country, travel_style, planned_visit_date, search_destinations, group_age_range, group_type, dietary_requirements, special_requirements, budget_per_person_rmy, num_pax')
      .eq('id', user.id)
      .maybeSingle(),
    getFeaturedPackages(3),
    supabase.from('tour_guide_public_details').select('id, full_name, avatar_url, average_rating, total_reviews, badge_languages').order('full_name', { ascending: true }).limit(60),
    supabase.from('guide_recommendations').select('tour_guide_id').eq('recommender_id', user.id),
    supabase.from('bookings').select('tg_id').eq('explorer_id', user.id).in('status', ['confirmed', 'completed']),
  ])
  if (profile?.role !== 'explorer') redirect('/onboarding')
  if (!explorer) redirect('/onboarding/explorer')

  const recommendedIds = new Set((recommendedResult.data ?? []).map((row) => row.tour_guide_id))
  const bookedIds = new Set((bookedResult.data ?? []).map((row) => row.tg_id))
  const guides = (guidesResult.data ?? [])
    .map((guide) => ({
      id: guide.id,
      name: guide.full_name ?? 'Local tour guide',
      avatarUrl: guide.avatar_url,
      rating: Number(guide.average_rating),
      reviewCount: guide.total_reviews,
      languages: guide.badge_languages,
      recommended: recommendedIds.has(guide.id),
      bookedWith: bookedIds.has(guide.id),
    }))
    .sort((a, b) => Number(b.bookedWith) - Number(a.bookedWith))

  return (
    <>
      <AppHeader />
      <ExplorerDashboard
        guides={guides}
        profile={{
          name: profile.full_name ?? '',
          phone: profile.phone ?? '',
          avatarUrl: profile.avatar_url,
          avatarPath: profile.avatar_path,
          ...explorer,
          destinations: explorer.search_destinations.join(', '),
          age: explorer.age ?? 0,
          country: explorer.country ?? '',
          travelStyle: explorer.travel_style ?? 'solo',
          visitDate: explorer.planned_visit_date ?? '',
          ageRange: explorer.group_age_range ?? '',
          groupType: explorer.group_type,
          dietary: explorer.dietary_requirements ?? '',
          specialRequirements: explorer.special_requirements ?? '',
          budget: explorer.budget_per_person_rmy,
          numPax: explorer.num_pax,
        }}
        packages={packages}
      />
    </>
  )
}
