'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { PACKAGES_TAG } from '@/lib/supabase/queries'

async function requireAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.role !== 'admin') redirect('/onboarding')
  return supabase
}

export async function setGuideVerificationStatus(
  guideId: string,
  status: 'verified' | 'rejected',
) {
  const supabase = await requireAdmin()
  const { error } = await supabase.rpc('set_tour_guide_verification_status', {
    p_guide_id: guideId,
    p_status: status,
  })

  if (error) throw new Error(error.message)
  updateTag(PACKAGES_TAG)
  revalidatePath('/admin', 'layout')
}

export async function setUserAccountStatus(
  userId: string,
  status: 'active' | 'suspended' | 'banned',
  reason = '',
) {
  const supabase = await requireAdmin()
  if (!z.string().uuid().safeParse(userId).success) throw new Error('Invalid account.')
  if (!['active', 'suspended', 'banned'].includes(status)) throw new Error('Invalid account status.')
  const cleanReason = reason.trim().slice(0, 400)

  const { data: target, error: lookupError } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', userId)
    .maybeSingle()
  if (lookupError) throw new Error(lookupError.message)
  if (!target) throw new Error('Account not found.')
  if (target.role === 'admin') throw new Error('Admin accounts cannot be suspended or banned here.')

  const { error } = await supabase
    .from('profiles')
    .update({
      account_status: status,
      status_reason: status === 'active' ? null : cleanReason || null,
      status_updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
  if (error) throw new Error(error.message)
  revalidatePath('/admin', 'layout')
  revalidatePath('/dashboard/agency')
  revalidatePath('/dashboard/tour-guide')
  updateTag(PACKAGES_TAG)
}

export async function setAgencyApplicationStatus(
  agencyId: string,
  status: 'approved' | 'rejected',
) {
  const supabase = await requireAdmin()
  if (!z.string().uuid().safeParse(agencyId).success) throw new Error('Invalid agency.')
  if (status !== 'approved' && status !== 'rejected') throw new Error('Invalid application decision.')

  const { error } = await supabase
    .from('agencies')
    .update({ application_status: status })
    .eq('id', agencyId)
  if (error) throw new Error(error.message)
  revalidatePath('/admin', 'layout')
  revalidatePath(`/agencies/${agencyId}`)
  updateTag(PACKAGES_TAG)
}
