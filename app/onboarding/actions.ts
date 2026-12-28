'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { tourGuideSchema, explorerSchema } from '@/lib/validations/onboarding'

export type OnboardingActionState = {
  error?: string
  fieldErrors?: Record<string, string[]>
}


/** Records which role the user picked, before the detail form is filled in. */
export async function setRole(role: 'tour_guide' | 'explorer' | 'agency') {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  const { data: existingProfile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (existingProfile?.role && existingProfile.role !== role) {
    throw new Error('Account role cannot be changed after selection.')
  }

  const { error } = await supabase.from('profiles').upsert({ id: user.id, role })

  if (error) {
    throw new Error(error.message)
  }
}

export async function submitTourGuideOnboarding(
  _prevState: OnboardingActionState,
  formData: FormData
): Promise<OnboardingActionState> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  const parsed = tourGuideSchema.safeParse({
    fullName: formData.get('fullName'),
    icNumber: formData.get('icNumber'),
    age: formData.get('age'),
    phone: formData.get('phone'),
    tgLicenseNumber: formData.get('tgLicenseNumber'),
    badgeLanguages: formData.getAll('badgeLanguages'),
    employmentType: formData.get('employmentType'),
    targetMarkets: formData.getAll('targetMarkets'),
    bio: formData.get('bio') ?? '',
  })

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors }
  }

  const data = parsed.data

  // Atomic: sets profiles.role + full_name/phone, inserts tour_guides row,
  // and encrypts the IC number server-side. See
  // supabase/migrations/002_onboarding_rpc.sql.
  const { error } = await supabase.rpc('complete_tour_guide_onboarding', {
    p_full_name: data.fullName,
    p_phone: data.phone,
    p_ic_number: data.icNumber,
    p_age: data.age,
    p_tg_license_number: data.tgLicenseNumber,
    p_badge_languages: data.badgeLanguages,
    p_employment_type: data.employmentType,
    p_target_markets: data.targetMarkets,
    p_bio: data.bio || null,
  })

  if (error) {
    if (error.code === '23505') {
      return { error: 'That TG license number is already registered.' }
    }
    return { error: error.message }
  }

  redirect('/dashboard/tour-guide')
}

export async function submitExplorerOnboarding(
  _prevState: OnboardingActionState,
  formData: FormData
): Promise<OnboardingActionState> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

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

  if (!parsed.success) {
    return { fieldErrors: parsed.error.flatten().fieldErrors }
  }

  const data = parsed.data

  const { error } = await supabase.rpc('complete_explorer_onboarding', {
    p_full_name: data.fullName,
    p_phone: data.phone,
    p_age: data.age,
    p_country: data.country,
    p_travel_style: data.travelStyle,
    p_planned_visit_date: data.plannedVisitDate,
    p_search_destinations: data.searchDestinations
      ? data.searchDestinations.split(',').map((destination) => destination.trim()).filter(Boolean)
      : [],
    p_group_age_range: data.groupAgeRange || null,
    p_group_type: data.groupType,
    p_dietary_requirements: data.dietaryRequirements || null,
    p_special_requirements: data.specialRequirements || null,
    p_budget_per_person_rmy: data.budgetPerPerson,
    p_num_pax: data.numPax,
  })

  if (error) {
    return { error: error.message }
  }

  redirect('/dashboard/explorer')
}
