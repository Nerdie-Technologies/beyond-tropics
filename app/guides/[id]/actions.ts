'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

export async function setGuideRecommendation(guideId: string, recommend: boolean) {
  if (!z.string().uuid().safeParse(guideId).success) throw new Error('Invalid guide.')
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/auth/login?next=%2Fguides%2F${guideId}`)

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (profile?.role !== 'explorer') throw new Error('Only guest accounts can recommend a guide.')

  const { error } = recommend
    ? await supabase.from('guide_recommendations').insert({ tour_guide_id: guideId, recommender_id: user.id })
    : await supabase.from('guide_recommendations').delete().eq('tour_guide_id', guideId).eq('recommender_id', user.id)
  // 23505: already recommended, for example from another tab.
  if (error && error.code !== '23505') throw new Error(error.message)
  revalidatePath(`/guides/${guideId}`)
  revalidatePath('/dashboard/explorer')
}
