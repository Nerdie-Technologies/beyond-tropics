'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { GUIDES_TAG } from '@/lib/supabase/queries'
import { createClient } from '@/lib/supabase/server'

const schema = z.object({ bookingId: z.string().uuid(), status: z.enum(['confirmed', 'cancelled', 'completed']) })
export type HostBookingStatus = z.infer<typeof schema>['status']

/** Ownership and allowed changes are enforced by update_booking_status(). */
export async function setBookingStatus(bookingId: string, status: HostBookingStatus): Promise<{ error?: string }> {
  const parsed = schema.safeParse({ bookingId, status })
  if (!parsed.success) return { error: 'That booking could not be found.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { error } = await supabase.rpc('update_booking_status', { p_booking_id: parsed.data.bookingId, p_status: parsed.data.status })
  if (error) return { error: error.message }
  revalidatePath('/dashboard/tour-guide')
  updateTag(GUIDES_TAG)
  revalidatePath('/dashboard/agency')
  return {}
}
