'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { SERVICES, UNITS } from '@/lib/guide-rates'
import { GUIDES_TAG } from '@/lib/supabase/queries'
import { createClient } from '@/lib/supabase/server'

export type RateState = { error?: string; success?: string }

const rateSchema = z.object({
  service: z.enum(SERVICES),
  label: z.string().trim().max(80, 'Keep the service name under 80 characters.'),
  price_rmy: z.string().trim().min(1, 'Enter your rate.').pipe(z.coerce.number<string>('Enter your rate as a number.').positive('Your rate must be more than zero.').max(100_000, 'A rate can be RM 100,000 at most.')),
  unit: z.enum(UNITS),
  note: z.string().trim().max(200, 'Keep the note under 200 characters.'),
}).refine((rate) => rate.service !== 'custom' || rate.label.length >= 2, 'Name your custom service.')

async function requireGuide() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')
  return { supabase, guideId: user.id }
}

function refresh(guideId: string) {
  revalidatePath('/dashboard/tour-guide/profile')
  revalidatePath(`/guides/${guideId}`)
  updateTag(GUIDES_TAG)
}

/** Adds a rate, or updates one when the form carries a rateId. */
export async function saveRate(_previousState: RateState, formData: FormData): Promise<RateState> {
  const { supabase, guideId } = await requireGuide()
  const field = (name: string) => String(formData.get(name) ?? '')
  const parsed = rateSchema.safeParse({ service: field('service'), label: field('label'), price_rmy: field('price'), unit: field('unit'), note: field('note') })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the rate.' }
  const row = { ...parsed.data, label: parsed.data.service === 'custom' ? parsed.data.label : '' }

  const rateId = field('rateId')
  if (rateId) {
    if (!z.string().uuid().safeParse(rateId).success) return { error: 'That rate could not be found.' }
    const { data, error } = await supabase.from('guide_rates').update(row).eq('id', rateId).eq('tour_guide_id', guideId).select('id').maybeSingle()
    if (error) return { error: error.message }
    if (!data) return { error: 'That rate could not be found.' }
  } else {
    const { error } = await supabase.from('guide_rates').insert({ ...row, tour_guide_id: guideId })
    if (error) return { error: error.message }
  }
  refresh(guideId)
  return { success: 'Rate saved.' }
}

export async function deleteRate(rateId: string): Promise<RateState> {
  const { supabase, guideId } = await requireGuide()
  if (!z.string().uuid().safeParse(rateId).success) return { error: 'That rate could not be found.' }
  const { error } = await supabase.from('guide_rates').delete().eq('id', rateId).eq('tour_guide_id', guideId)
  if (error) return { error: error.message }
  refresh(guideId)
  return { success: 'Rate deleted.' }
}
