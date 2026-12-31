'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { malaysiaToday } from '@/lib/guide-analytics'
import { createClient } from '@/lib/supabase/server'

export type JobActionState = { error?: string; success?: string }

const jobSchema = z.object({
  title: z.string().trim().min(2, 'Describe the job in at least 2 characters.').max(120),
  jobDate: z.string().date('Choose the date of the job.'),
  location: z.string().trim().max(120),
  clientName: z.string().trim().max(120),
  guestCount: z.union([z.literal('').transform(() => null), z.coerce.number().int().min(1, 'Guests must be at least 1.').max(500, 'Guests can be 500 at most.')]),
  earnings: z.string().trim().min(1, 'Enter what you earned.').pipe(z.coerce.number<string>('Enter what you earned as a number.').min(0, 'Earnings cannot be negative.').max(1_000_000, 'Earnings can be RM 1,000,000 at most.')),
})

async function requireGuide() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (profile?.role !== 'tour_guide') redirect('/onboarding')
  return { supabase, guideId: user.id }
}

/** Adds a past job, or updates one when the form carries a jobId. */
export async function savePastJob(_previousState: JobActionState, formData: FormData): Promise<JobActionState> {
  const { supabase, guideId } = await requireGuide()
  const field = (name: string) => String(formData.get(name) ?? '')
  const parsed = jobSchema.safeParse({
    title: field('title'),
    jobDate: field('jobDate'),
    location: field('location'),
    clientName: field('clientName'),
    guestCount: field('guestCount'),
    earnings: field('earnings'),
  })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the job details.' }
  if (parsed.data.jobDate > malaysiaToday()) return { error: 'Past jobs cannot be in the future.' }

  const row = {
    title: parsed.data.title,
    job_date: parsed.data.jobDate,
    location: parsed.data.location,
    client_name: parsed.data.clientName,
    guest_count: parsed.data.guestCount,
    earnings_rmy: parsed.data.earnings,
  }
  const jobId = field('jobId')
  if (jobId) {
    if (!z.string().uuid().safeParse(jobId).success) return { error: 'That job could not be found.' }
    const { data, error } = await supabase.from('guide_past_jobs').update(row).eq('id', jobId).eq('tour_guide_id', guideId).select('id').maybeSingle()
    if (error) return { error: error.message }
    if (!data) return { error: 'That job could not be found.' }
  } else {
    const { error } = await supabase.from('guide_past_jobs').insert({ ...row, tour_guide_id: guideId })
    if (error) return { error: error.message }
  }
  revalidatePath('/dashboard/tour-guide')
  return { success: jobId ? 'Job updated.' : 'Job added.' }
}

export async function deletePastJob(jobId: string): Promise<JobActionState> {
  const { supabase, guideId } = await requireGuide()
  if (!z.string().uuid().safeParse(jobId).success) return { error: 'That job could not be found.' }
  const { error } = await supabase.from('guide_past_jobs').delete().eq('id', jobId).eq('tour_guide_id', guideId)
  if (error) return { error: error.message }
  revalidatePath('/dashboard/tour-guide')
  return { success: 'Job deleted.' }
}

const correctionSchema = z.object({
  kind: z.enum(['booking', 'agency']),
  jobId: z.string().uuid(),
  reason: z.string().trim().min(5, 'Say in a few words why the job did not happen.').max(500, 'Keep the reason to 500 characters.'),
})

/**
 * Marks a past tour or agency job cancelled when it did not happen. The
 * database checks the job is this guide's, records who changed it and why,
 * and shows the change to the agency and administrators.
 */
export async function correctPastJob(kind: 'booking' | 'agency', jobId: string, reason: string): Promise<JobActionState> {
  const { supabase } = await requireGuide()
  const parsed = correctionSchema.safeParse({ kind, jobId, reason })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the reason.' }
  const { error } = await supabase.rpc('correct_past_job', {
    p_booking_id: parsed.data.kind === 'booking' ? parsed.data.jobId : null,
    p_request_id: parsed.data.kind === 'agency' ? parsed.data.jobId : null,
    p_reason: parsed.data.reason,
  })
  if (error) return { error: error.message }
  revalidatePath('/dashboard/tour-guide')
  revalidatePath('/dashboard/agency')
  return { success: 'Marked as cancelled. Your earnings are updated.' }
}
