'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { PACKAGES_TAG } from '@/lib/supabase/queries'

export type AgencyActionState = { error?: string; success?: string; fieldErrors?: Record<string, string[]> }

const agencyProfileSchema = z.object({
  agencyName: z.string().trim().min(2).max(120),
  registrationNumber: z.string().trim().max(80).optional().or(z.literal('')),
  companyBio: z.string().trim().max(1200).optional().or(z.literal('')),
})

const guideRequestSchema = z.object({
  guideId: z.string().uuid(),
  packageId: z.union([z.literal(''), z.string().uuid()]),
  bookingId: z.union([z.literal(''), z.string().uuid()]),
  startDate: z.string().date(),
  endDate: z.string().date(),
  guestCount: z.coerce.number().int().min(1).max(100),
  offeredRate: z.preprocess((value) => value === '' || value === null ? null : Number(value), z.number().finite().min(0).max(100000).nullable()),
  message: z.string().trim().max(1000).optional().or(z.literal('')),
})

async function requireAgency() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()
  if (profile?.role !== 'agency') redirect('/onboarding')
  return { supabase, agencyId: user.id }
}

export async function updateAgencyProfile(
  _previousState: AgencyActionState,
  formData: FormData,
): Promise<AgencyActionState> {
  const { supabase, agencyId } = await requireAgency()
  const parsed = agencyProfileSchema.safeParse({
    agencyName: formData.get('agencyName'),
    registrationNumber: formData.get('registrationNumber'),
    companyBio: formData.get('companyBio'),
  })
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors }

  const { error } = await supabase.from('agencies').update({
    agency_name: parsed.data.agencyName,
    registration_number: parsed.data.registrationNumber || null,
    company_bio: parsed.data.companyBio || '',
  }).eq('id', agencyId)
  if (error) return { error: error.message }

  revalidatePath('/dashboard/agency')
  revalidatePath(`/agencies/${agencyId}`)
  updateTag(PACKAGES_TAG)
  return { success: 'Agency profile updated.' }
}

export async function createGuideRequest(
  _previousState: AgencyActionState,
  formData: FormData,
): Promise<AgencyActionState> {
  const { supabase, agencyId } = await requireAgency()
  const parsed = guideRequestSchema.safeParse({
    guideId: formData.get('guideId'),
    packageId: formData.get('packageId') ?? '',
    bookingId: formData.get('bookingId') ?? '',
    startDate: formData.get('startDate'),
    endDate: formData.get('endDate'),
    guestCount: formData.get('guestCount'),
    offeredRate: formData.get('offeredRate') ?? '',
    message: formData.get('message') ?? '',
  })
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors }
  if (parsed.data.endDate < parsed.data.startDate) return { error: 'End date must be on or after the start date.' }
  if (parsed.data.startDate < new Date().toISOString().slice(0, 10)) return { error: 'Choose a future date.' }
  const requestedDays = (Date.parse(`${parsed.data.endDate}T00:00:00Z`) - Date.parse(`${parsed.data.startDate}T00:00:00Z`)) / 86400000 + 1
  if (requestedDays > 31) return { error: 'Guide requests can cover up to 31 days.' }

  const { data: guide } = await supabase
    .from('tour_guide_public_details')
    .select('id')
    .eq('id', parsed.data.guideId)
    .maybeSingle()
  if (!guide) return { error: 'That guide is not available for agency requests.' }

  const { data: freeDates, error: availabilityError } = await supabase
    .from('tour_guide_public_availability')
    .select('available_date')
    .eq('tour_guide_id', parsed.data.guideId)
    .gte('available_date', parsed.data.startDate)
    .lte('available_date', parsed.data.endDate)
  if (availabilityError) return { error: availabilityError.message }
  const availableDateSet = new Set((freeDates ?? []).map((slot) => slot.available_date))
  for (let day = 0; day < requestedDays; day++) {
    const date = new Date(Date.parse(`${parsed.data.startDate}T00:00:00Z`) + day * 86400000).toISOString().slice(0, 10)
    if (!availableDateSet.has(date)) return { error: `The guide has not marked ${date} available.` }
  }

  if (parsed.data.packageId) {
    const { data: guidePackage } = await supabase
      .from('tour_packages')
      .select('id')
      .eq('id', parsed.data.packageId)
      .eq('tg_id', parsed.data.guideId)
      .eq('is_active', true)
      .maybeSingle()
    if (!guidePackage) return { error: 'Choose an active package owned by this guide.' }
  }

  if (parsed.data.bookingId) {
    const { data: booking } = await supabase
      .from('bookings')
      .select('id')
      .eq('id', parsed.data.bookingId)
      .eq('agency_id', agencyId)
      .maybeSingle()
    if (!booking) return { error: 'That guest request could not be found.' }
  }

  const { error } = await supabase.from('agency_guide_requests').insert({
    agency_id: agencyId,
    tour_guide_id: parsed.data.guideId,
    package_id: parsed.data.packageId || null,
    booking_id: parsed.data.bookingId || null,
    start_date: parsed.data.startDate,
    end_date: parsed.data.endDate,
    guest_count: parsed.data.guestCount,
    offered_rate_rmy: parsed.data.offeredRate,
    message: parsed.data.message || '',
  })
  if (error) return { error: error.message }
  revalidatePath('/dashboard/agency')
  revalidatePath('/dashboard/tour-guide')
  return { success: 'Guide request sent.' }
}

/** Links a guide request to a guest booking, or unlinks it. Ownership and dates are checked by the function. */
export async function assignGuideRequest(requestId: string, bookingId: string | null): Promise<{ error?: string }> {
  const parsed = z.object({ requestId: z.string().uuid(), bookingId: z.string().uuid().nullable() }).safeParse({ requestId, bookingId })
  if (!parsed.success) return { error: 'That guide request could not be found.' }
  const { supabase } = await requireAgency()
  const { error } = await supabase.rpc('assign_guide_request', { p_request_id: parsed.data.requestId, p_booking_id: parsed.data.bookingId })
  if (error) return { error: error.message }
  revalidatePath('/dashboard/agency')
  return {}
}

const flagSchema = z.object({ correctionId: z.string().uuid(), note: z.string().trim().max(500, 'Keep the note to 500 characters.') })

/** Asks Beyond Tropics to review a job a guide marked cancelled. */
export async function flagJobCorrection(correctionId: string, note: string): Promise<{ error?: string }> {
  const { supabase } = await requireAgency()
  const parsed = flagSchema.safeParse({ correctionId, note })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the note.' }
  const { error } = await supabase.rpc('flag_job_correction', { p_correction_id: parsed.data.correctionId, p_note: parsed.data.note })
  if (error) return { error: error.message }
  revalidatePath('/dashboard/agency')
  revalidatePath('/dashboard/tour-guide')
  return {}
}
