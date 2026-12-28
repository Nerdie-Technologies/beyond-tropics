'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

export type AgencyOnboardingState = { error?: string; fieldErrors?: Record<string, string[]> }

const agencySchema = z.object({
  agencyName: z.string().trim().min(2, 'Enter your agency name.').max(120),
  registrationNumber: z.string().trim().max(80).optional().or(z.literal('')),
  companyBio: z.string().trim().max(1200).optional().or(z.literal('')),
  avatarUrl: z.union([z.literal(''), z.string().url()]),
})

export async function saveAgencyProfile(
  _previousState: AgencyOnboardingState,
  formData: FormData,
): Promise<AgencyOnboardingState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()
  if (profile?.role !== 'agency') redirect('/onboarding')

  const parsed = agencySchema.safeParse({
    agencyName: formData.get('agencyName'),
    registrationNumber: formData.get('registrationNumber'),
    companyBio: formData.get('companyBio'),
    avatarUrl: formData.get('avatarUrl') ?? '',
  })
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors }

  const { error: profileError } = await supabase
    .from('profiles')
    .update({ avatar_url: parsed.data.avatarUrl || null })
    .eq('id', user.id)
  if (profileError) return { error: profileError.message }

  const { error } = await supabase.from('agencies').upsert({
    id: user.id,
    agency_name: parsed.data.agencyName,
    registration_number: parsed.data.registrationNumber || null,
    company_bio: parsed.data.companyBio || '',
  })
  if (error) return { error: error.message }

  revalidatePath('/dashboard/agency')
  redirect('/dashboard/agency')
}
