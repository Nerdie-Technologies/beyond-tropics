'use server'

import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

export type BookingActionState = { error?: string; fieldErrors?: Record<string, string[]> }

const bookingSchema = z.object({
  packageId: z.string().uuid(),
  bookingDate: z.string().date(),
  numPax: z.coerce.number().int().min(1).max(100),
})

export async function requestTourBooking(
  _previousState: BookingActionState,
  formData: FormData,
): Promise<BookingActionState> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/auth/login?next=%2Fbookings%2Fnew`)

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()
  if (profile?.role !== 'explorer') redirect('/onboarding')

  const parsed = bookingSchema.safeParse({
    packageId: formData.get('packageId'),
    bookingDate: formData.get('bookingDate'),
    numPax: formData.get('numPax'),
  })
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors }
  if (parsed.data.bookingDate < new Date().toISOString().slice(0, 10)) {
    return { error: 'Choose a future date.' }
  }

  const { data: conversationId, error } = await supabase.rpc('create_guest_booking', {
    p_package_id: parsed.data.packageId,
    p_booking_date: parsed.data.bookingDate,
    p_num_pax: parsed.data.numPax,
  })
  if (error) return { error: error.message }
  redirect(`/messages/${conversationId}`)
}
