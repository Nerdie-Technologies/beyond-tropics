'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { DEFAULT_REMIND_DAYS } from '@/lib/certifications'
import { createClient } from '@/lib/supabase/server'

export type CertificationActionState = { error?: string; success?: string }

const optionalDate = z.union([z.literal('').transform(() => null), z.string().date('Choose a valid date.')])

const certificationSchema = z.object({
  name: z.string().trim().min(2, 'Name the certification or licence in at least 2 characters.').max(120, 'Keep the name under 120 characters.'),
  issuer: z.string().trim().max(120, 'Keep the issuer under 120 characters.'),
  referenceNumber: z.string().trim().max(80, 'Keep the number under 80 characters.'),
  issuedOn: optionalDate,
  expiresOn: optionalDate,
  remindDays: z.union([z.literal('').transform(() => DEFAULT_REMIND_DAYS), z.coerce.number().int().min(1, 'Remind you at least 1 day ahead.').max(365, 'Reminders can start up to 365 days ahead.')]),
  notes: z.string().trim().max(500, 'Keep the notes under 500 characters.'),
}).refine((cert) => !cert.issuedOn || !cert.expiresOn || cert.expiresOn >= cert.issuedOn, 'The expiry date cannot be before the issue date.')

async function requireGuide() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=%2Fdashboard%2Ftour-guide')
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (profile?.role !== 'tour_guide') redirect('/onboarding')
  return { supabase, guideId: user.id }
}

/** Adds a certification, or updates one when the form carries a certificationId. */
export async function saveCertification(_previousState: CertificationActionState, formData: FormData): Promise<CertificationActionState> {
  const { supabase, guideId } = await requireGuide()
  const field = (name: string) => String(formData.get(name) ?? '')
  const parsed = certificationSchema.safeParse({
    name: field('name'),
    issuer: field('issuer'),
    referenceNumber: field('referenceNumber'),
    issuedOn: field('issuedOn'),
    expiresOn: field('expiresOn'),
    remindDays: field('remindDays'),
    notes: field('notes'),
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the details.' }

  const row = {
    name: parsed.data.name,
    issuer: parsed.data.issuer,
    reference_number: parsed.data.referenceNumber,
    issued_on: parsed.data.issuedOn,
    expires_on: parsed.data.expiresOn,
    remind_days_before: parsed.data.remindDays,
    notes: parsed.data.notes,
  }
  const certificationId = field('certificationId')
  if (certificationId) {
    if (!z.string().uuid().safeParse(certificationId).success) return { error: 'That certification could not be found.' }
    const { data, error } = await supabase.from('guide_certifications').update(row).eq('id', certificationId).eq('tour_guide_id', guideId).select('id').maybeSingle()
    if (error) return { error: error.message }
    if (!data) return { error: 'That certification could not be found.' }
  } else {
    const { error } = await supabase.from('guide_certifications').insert({ ...row, tour_guide_id: guideId })
    if (error) return { error: error.message }
  }
  revalidatePath('/dashboard/tour-guide')
  return { success: certificationId ? 'Certification updated.' : 'Certification added.' }
}

export async function deleteCertification(certificationId: string): Promise<CertificationActionState> {
  const { supabase, guideId } = await requireGuide()
  if (!z.string().uuid().safeParse(certificationId).success) return { error: 'That certification could not be found.' }
  const { error } = await supabase.from('guide_certifications').delete().eq('id', certificationId).eq('tour_guide_id', guideId)
  if (error) return { error: error.message }
  revalidatePath('/dashboard/tour-guide')
  return { success: 'Certification deleted.' }
}
