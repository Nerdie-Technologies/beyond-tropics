'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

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
  revalidatePath('/admin')
}
