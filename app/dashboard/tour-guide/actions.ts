'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { GUIDES_TAG } from '@/lib/supabase/queries'

async function requireGuide() {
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

  if (profile?.role !== 'tour_guide') redirect('/onboarding')
  return { supabase, guideId: user.id }
}

export async function setAvailability(availableDate: string, isAvailable: boolean) {
  const { supabase, guideId } = await requireGuide()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(availableDate)) throw new Error('Invalid date.')

  const parsedDate = new Date(`${availableDate}T00:00:00.000Z`)
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== availableDate) {
    throw new Error('Invalid date.')
  }

  const today = new Date().toISOString().slice(0, 10)
  if (availableDate < today) throw new Error('Past dates cannot be changed.')

  if (!isAvailable) {
    const { data: booking, error: bookingError } = await supabase
      .from('bookings')
      .select('id')
      .eq('tg_id', guideId)
      .eq('booking_date', availableDate)
      .in('status', ['pending', 'confirmed'])
      .limit(1)
      .maybeSingle()

    if (bookingError) throw new Error(bookingError.message)
    if (booking) throw new Error('There is a pending or confirmed booking on this date.')
  }

  const { error } = await supabase.from('tour_guide_availability').upsert(
    { tg_id: guideId, available_date: availableDate, is_available: isAvailable },
    { onConflict: 'tg_id,available_date' },
  )

  if (error) throw new Error(error.message)
  revalidatePath('/dashboard/tour-guide')
  updateTag(GUIDES_TAG)
}

export async function setAvailabilityBatch(
  changes: { date: string; isAvailable: boolean }[],
) {
  const { supabase, guideId } = await requireGuide()
  const parsed = z.array(z.object({ date: z.string().date(), isAvailable: z.boolean() })).min(1).max(504).safeParse(changes)
  if (!parsed.success) throw new Error('Select one or more valid dates.')

  const uniqueChanges = [...new Map(parsed.data.map((change) => [change.date, change])).values()]
  const today = new Date().toISOString().slice(0, 10)
  if (uniqueChanges.some((change) => change.date < today)) throw new Error('Past dates cannot be changed.')

  const datesToClose = uniqueChanges.filter((change) => !change.isAvailable).map((change) => change.date)
  if (datesToClose.length) {
    const [{ data: bookings, error: bookingError }, { data: agencyRequests, error: requestError }] = await Promise.all([
      supabase
      .from('bookings')
      .select('booking_date')
      .eq('tg_id', guideId)
      .in('booking_date', datesToClose)
      .in('status', ['pending', 'confirmed'])
      ,
      supabase
        .from('agency_guide_requests')
        .select('start_date, end_date')
        .eq('tour_guide_id', guideId)
        .eq('status', 'accepted')
        .lte('start_date', datesToClose[datesToClose.length - 1])
        .gte('end_date', datesToClose[0]),
    ])

    if (bookingError) throw new Error(bookingError.message)
    if (requestError) throw new Error(requestError.message)
    const reservedDates = new Set((bookings ?? []).map((booking) => booking.booking_date))
    for (const request of agencyRequests ?? []) {
      for (const date of datesToClose) {
        if (date >= request.start_date && date <= request.end_date) reservedDates.add(date)
      }
    }
    const conflictDate = datesToClose.find((date) => reservedDates.has(date))
    if (conflictDate) throw new Error(`Cannot close ${conflictDate}; it has a pending, confirmed, or accepted booking.`)
  }

  const { error } = await supabase.from('tour_guide_availability').upsert(
    uniqueChanges.map((change) => ({ tg_id: guideId, available_date: change.date, is_available: change.isAvailable })),
    { onConflict: 'tg_id,available_date' },
  )

  if (error) throw new Error(error.message)
  revalidatePath('/dashboard/tour-guide')
  updateTag(GUIDES_TAG)
}

export async function respondToAgencyGuideRequest(requestId: string, response: 'accepted' | 'declined') {
  const { supabase } = await requireGuide()
  if (!z.string().uuid().safeParse(requestId).success) throw new Error('Invalid request.')
  if (response !== 'accepted' && response !== 'declined') throw new Error('Invalid response.')

  const { error } = await supabase.rpc('respond_to_agency_guide_request', {
    p_request_id: requestId,
    p_response: response,
  })
  if (error) throw new Error(error.message)
  revalidatePath('/dashboard/tour-guide')
  updateTag(GUIDES_TAG)
  revalidatePath('/dashboard/agency')
}
