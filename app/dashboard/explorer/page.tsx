import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getFeaturedPackages } from '@/lib/supabase/queries'
import { ExplorerDashboard } from './explorer-dashboard'

export const instant = false

export default async function ExplorerDashboardPage() {
  await connection()
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=%2Fdashboard%2Fexplorer')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, full_name, phone, avatar_url, avatar_path')
    .eq('id', user.id)
    .maybeSingle()
  if (profile?.role !== 'explorer') redirect('/onboarding')

  const { data: explorer } = await supabase
    .from('explorers')
    .select('age, country, travel_style, planned_visit_date, search_destinations, group_age_range, group_type, dietary_requirements, special_requirements, budget_per_person_rmy, num_pax')
    .eq('id', user.id)
    .maybeSingle()
  if (!explorer) redirect('/onboarding/explorer')

  const packages = await getFeaturedPackages(3)
  return (
    <ExplorerDashboard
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
  )
}
