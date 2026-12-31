'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

export type PaymentActionState = { error?: string; success?: string }

const jobSchema = z.object({
  kind: z.enum(['booking', 'agency', 'logged']),
  jobId: z.string().uuid('That job could not be found.'),
})

const markSchema = jobSchema.extend({
  status: z.enum(['paid', 'unpaid'], 'Choose paid or unpaid.'),
  dueOn: z.union([z.literal('').transform(() => null), z.string().date('Choose a due date.')]),
  paidOn: z.union([z.literal('').transform(() => null), z.string().date('Choose the date you were paid.')]),
  note: z.string().trim().max(300, 'Keep the note to 300 characters.'),
})

async function requireGuide() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (profile?.role !== 'tour_guide') redirect('/onboarding')
  return supabase
}

function refresh() {
  revalidatePath('/dashboard/tour-guide')
  revalidatePath('/dashboard/agency')
}

/**
 * Marks one of the guide's jobs paid or unpaid. The database checks the job
 * is theirs and not cancelled. Nothing is sent to anyone.
 */
export async function setJobPayment(input: { kind: string; jobId: string; status: string; dueOn: string; paidOn: string; note: string }): Promise<PaymentActionState> {
  const supabase = await requireGuide()
  const parsed = markSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the payment details.' }
  const { kind, jobId, status, dueOn, paidOn, note } = parsed.data
  const { error } = await supabase.rpc('set_job_payment', {
    p_kind: kind,
    p_job_id: jobId,
    p_status: status,
    p_due_on: dueOn,
    p_paid_on: status === 'paid' ? paidOn : null,
    p_note: note,
  })
  if (error) return { error: error.message }
  refresh()
  return { success: status === 'paid' ? 'Marked as paid.' : 'Marked as unpaid.' }
}

/** Takes the paid or unpaid mark off a job. */
export async function clearJobPayment(kind: string, jobId: string): Promise<PaymentActionState> {
  const supabase = await requireGuide()
  const parsed = jobSchema.safeParse({ kind, jobId })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'That job could not be found.' }
  const { error } = await supabase.rpc('clear_job_payment', { p_kind: parsed.data.kind, p_job_id: parsed.data.jobId })
  if (error) return { error: error.message }
  refresh()
  return { success: 'Mark removed.' }
}
