'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { explorerSchema } from '@/lib/validations/onboarding'

export type ExplorerActionState = { error?: string; success?: string; fieldErrors?: Record<string, string[]> }

export async function updateExplorerProfile(
  _previousState: ExplorerActionState,
  formData: FormData,
): Promise<ExplorerActionState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()
  if (profile?.role !== 'explorer') redirect('/onboarding')

  const parsed = explorerSchema.safeParse({
    fullName: formData.get('fullName'),
    phone: formData.get('phone'),
    age: formData.get('age'),
    country: formData.get('country'),
    travelStyle: formData.get('travelStyle'),
    plannedVisitDate: formData.get('plannedVisitDate'),
    searchDestinations: formData.get('searchDestinations'),
    groupAgeRange: formData.get('groupAgeRange'),
    groupType: formData.get('groupType'),
    dietaryRequirements: formData.get('dietaryRequirements'),
    specialRequirements: formData.get('specialRequirements'),
    budgetPerPerson: formData.get('budgetPerPerson'),
    numPax: formData.get('numPax'),
  })
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors }

  const data = parsed.data
  const avatarUrl = z.union([z.literal(''), z.string().url()]).safeParse(formData.get('avatarUrl') ?? '')
  if (!avatarUrl.success) return { fieldErrors: { avatarUrl: ['Enter a valid image URL.'] } }
  const { error: profileError } = await supabase
    .from('profiles')
    .update({ full_name: data.fullName, phone: data.phone, avatar_url: avatarUrl.data || null })
    .eq('id', user.id)
  if (profileError) return { error: profileError.message }

  const { error } = await supabase
    .from('explorers')
    .update({
      age: data.age,
      country: data.country,
      travel_style: data.travelStyle,
      planned_visit_date: data.plannedVisitDate,
      search_destinations: data.searchDestinations
        ? data.searchDestinations.split(',').map((destination) => destination.trim()).filter(Boolean)
        : [],
      group_age_range: data.groupAgeRange || null,
      group_type: data.groupType,
      dietary_requirements: data.dietaryRequirements || null,
      special_requirements: data.specialRequirements || null,
      budget_per_person_rmy: data.budgetPerPerson,
      num_pax: data.numPax,
    })
    .eq('id', user.id)
  if (error) return { error: error.message }

  revalidatePath('/dashboard/explorer')
  return { success: 'Your guest profile is up to date.' }
}
