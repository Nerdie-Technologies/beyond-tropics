'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { PACKAGES_TAG } from '@/lib/supabase/queries'
import { STORIES_TAG } from '@/lib/supabase/stories'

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

/** Puts a tour in "Featured tours" on the home page, or takes it out. */
export async function setPackageFeatured(packageId: string, featured: boolean) {
  const supabase = await requireAdmin()
  if (!z.string().uuid().safeParse(packageId).success) throw new Error('Invalid package.')
  const table = supabase.from('featured_packages')
  const { error } = featured ? await table.insert({ package_id: packageId }) : await table.delete().eq('package_id', packageId)
  // Already featured, for example from a second tab.
  if (error && error.code !== '23505') throw new Error(error.message)
  updateTag(PACKAGES_TAG)
  revalidatePath('/admin', 'layout')
}

/** The last day a featured tour is shown. Empty means no end. */
export async function setFeaturedUntil(packageId: string, formData: FormData) {
  const supabase = await requireAdmin()
  const until = z.union([z.literal('').transform(() => null), z.string().date()]).safeParse(formData.get('until') ?? '')
  if (!z.string().uuid().safeParse(packageId).success || !until.success) throw new Error('Invalid date.')
  const { error } = await supabase.from('featured_packages').update({ featured_until: until.data }).eq('package_id', packageId)
  if (error) throw new Error(error.message)
  updateTag(PACKAGES_TAG)
  revalidatePath('/admin', 'layout')
}

/** A hidden story opens for nobody but its author. */
export async function setStoryHidden(storyId: string, hidden: boolean) {
  const supabase = await requireAdmin()
  if (!z.string().uuid().safeParse(storyId).success) throw new Error('Invalid story.')
  const { error } = await supabase.rpc('set_story_hidden', { p_story_id: storyId, p_hidden: hidden === true })
  if (error) throw new Error(error.message)
  updateTag(STORIES_TAG)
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
  updateTag(STORIES_TAG)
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

export async function setContactMessageHandled(messageId: string, handled: boolean) {
  const supabase = await requireAdmin()
  if (!z.string().uuid().safeParse(messageId).success) throw new Error('Invalid message.')
  const { error } = await supabase.from('contact_messages').update({ status: handled ? 'handled' : 'new' }).eq('id', messageId)
  if (error) throw new Error(error.message)
  revalidatePath('/admin', 'layout')
}

/** Puts a past job back the way it was before a guide marked it cancelled. */
export async function undoJobCorrection(correctionId: string) {
  const supabase = await requireAdmin()
  if (!z.string().uuid().safeParse(correctionId).success) throw new Error('Invalid correction.')
  const { error } = await supabase.rpc('undo_job_correction', { p_correction_id: correctionId })
  if (error) throw new Error(error.message)
  revalidatePath('/admin', 'layout')
  revalidatePath('/dashboard/tour-guide')
  revalidatePath('/dashboard/agency')
}
