'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

export async function toggleAgencyRecommendation(agencyId: string) {
  if (!z.string().uuid().safeParse(agencyId).success) throw new Error('Invalid agency.')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/auth/login?next=%2Fagencies%2F${agencyId}`)

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()
  if (profile?.role !== 'explorer') throw new Error('Only guest accounts can recommend an agency.')

  const { data: existing, error: lookupError } = await supabase
    .from('agency_recommendations')
    .select('id')
    .eq('agency_id', agencyId)
    .eq('recommender_id', user.id)
    .maybeSingle()
  if (lookupError) throw new Error(lookupError.message)

  if (existing) {
    const { error } = await supabase.from('agency_recommendations').delete().eq('id', existing.id)
    if (error) throw new Error(error.message)
  } else {
    const { error } = await supabase.from('agency_recommendations').insert({ agency_id: agencyId, recommender_id: user.id })
    if (error) throw new Error(error.message)
  }
  revalidatePath(`/agencies/${agencyId}`)
}
