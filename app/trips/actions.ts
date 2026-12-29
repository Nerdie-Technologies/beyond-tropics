'use server'

import Anthropic from '@anthropic-ai/sdk'
import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { malaysiaToday } from '@/lib/guide-analytics'
import { GUIDES_TAG } from '@/lib/supabase/queries'
import { createClient } from '@/lib/supabase/server'
import type { TripDetails } from '@/lib/saved-trips'
import { savedDaysSchema } from '@/lib/saved-trips-schema'
import { addDays, datesBetween } from '@/lib/trip-dates'
import { isPlannerEnabled, planTrip, type TripBrief, type TripPlan } from '@/lib/trip-planner'

const MAX_PLAN_DAYS = 7
const MAX_TRIP_DAYS = 31

export type PlanState = { error?: string; plan?: TripPlan; brief?: TripBrief }
export type RequestState = { error?: string; success?: string }

const optionalMoney = z.union([z.literal('').transform(() => null), z.coerce.number<string>('Enter the budget as a number.').positive('The budget must be more than zero.').max(1_000_000)])
const tripShape = {
  startDate: z.string().date('Choose a start date.'),
  endDate: z.string().date('Choose an end date.'),
  guests: z.coerce.number<string>('Enter the number of guests.').int().min(1, 'There must be at least one guest.').max(100, 'A trip can have 100 guests at most.'),
  budget: optionalMoney,
}

function checkDates(startDate: string, endDate: string, maxDays: number) {
  if (startDate < malaysiaToday()) return 'Choose a start date from today onwards.'
  if (endDate < startDate) return 'The trip cannot end before it starts.'
  if (endDate > addDays(startDate, maxDays - 1)) return `Choose ${maxDays} days or fewer.`
  return null
}

async function requireRole() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=%2Ftrips')
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', user.id).maybeSingle()
  if (!profile?.role) redirect('/onboarding')
  return { supabase, role: profile.role }
}

async function requireGuest() {
  const { supabase, role } = await requireRole()
  if (role !== 'explorer') redirect('/trips')
  return supabase
}

const fields = (formData: FormData, names: string[]) => Object.fromEntries(names.map((name) => [name, String(formData.get(name) ?? '').trim()]))

export async function createPlan(_previousState: PlanState, formData: FormData): Promise<PlanState> {
  if (!isPlannerEnabled()) return { error: 'The planner is not available right now. You can still write your own trip.' }
  const { supabase } = await requireRole()
  const parsed = z.object({ description: z.string().min(10, 'Tell us a little more about the trip you want.').max(1500, 'Keep the description under 1,500 characters.'), ...tripShape })
    .safeParse(fields(formData, ['description', 'startDate', 'endDate', 'guests', 'budget']))
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the trip details.' }
  const dateError = checkDates(parsed.data.startDate, parsed.data.endDate, MAX_PLAN_DAYS)
  if (dateError) return { error: dateError }

  const { data: allowed, error: usageError } = await supabase.rpc('claim_trip_plan')
  if (usageError) return { error: 'The planner is not available right now. You can still write your own trip.' }
  if (!allowed) return { error: 'You have used today’s 5 plans. Try again tomorrow, or write your own trip.' }

  try {
    const plan = await planTrip(parsed.data)
    return plan ? { plan, brief: parsed.data } : { error: 'We could not turn that into a plan. Try describing the trip differently.' }
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) return { error: 'The planner is busy. Please try again in a minute.' }
    console.error('Trip planner failed:', error instanceof Anthropic.APIError ? `${error.status} ${error.message}` : error)
    return { error: 'The planner could not finish this time. Please try again.' }
  }
}

export async function createTripRequest(_previousState: RequestState, formData: FormData): Promise<RequestState> {
  const supabase = await requireGuest()
  const parsed = z.object({
    title: z.string().min(3, 'Give the trip a title.').max(120, 'Keep the title under 120 characters.'),
    destination: z.string().min(2, 'Say where you want to go.').max(120, 'Keep the destination under 120 characters.'),
    details: z.string().max(4000, 'Keep the details under 4,000 characters.'),
    guideId: z.union([z.literal('').transform(() => null), z.string().uuid()]),
    ...tripShape,
  }).safeParse(fields(formData, ['title', 'destination', 'details', 'guideId', 'startDate', 'endDate', 'guests', 'budget']))
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the request.' }
  const trip = parsed.data
  const dateError = checkDates(trip.startDate, trip.endDate, MAX_TRIP_DAYS)
  if (dateError) return { error: dateError }

  const { error } = await supabase.from('trip_requests').insert({
    guide_id: trip.guideId,
    title: trip.title,
    destination: trip.destination,
    details: trip.details,
    start_date: trip.startDate,
    end_date: trip.endDate,
    num_pax: trip.guests,
    budget_rmy: trip.budget,
  })
  if (error) return { error: error.code === '42501' ? 'This request could not be sent. The guide may no longer be taking bookings.' : error.message }
  revalidatePath('/trips')
  return { success: trip.guideId ? 'Sent to your guide. Their offer will appear here.' : 'Sent to our guides and agencies. Offers will appear here.' }
}

const uuid = z.string().uuid()

const tripSchema = z.object({
  title: z.string().trim().min(3, 'Give the trip a title.').max(120, 'Keep the title under 120 characters.'),
  destination: z.string().trim().min(2, 'Say where you want to go.').max(120, 'Keep the destination under 120 characters.'),
  summary: z.string().trim().max(1000, 'Keep the summary under 1,000 characters.'),
  startDate: z.string().date('Choose a start date.'),
  endDate: z.string().date('Choose an end date.'),
  guests: z.number('Enter the number of guests.').int('Enter a whole number of guests.').min(1, 'There must be at least one guest.').max(100, 'A trip can have 100 guests at most.'),
  budget: z.number().positive('The budget must be more than zero.').max(1_000_000).nullable(),
  days: savedDaysSchema,
})

/** Saves a new trip, or changes one the person already has. */
export async function saveTrip(trip: TripDetails, id: string | null): Promise<{ id?: string; error?: string }> {
  if (id !== null && !uuid.safeParse(id).success) return { error: 'That trip could not be found.' }
  const parsed = tripSchema.safeParse(trip)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the trip.' }
  const { startDate, endDate, guests, budget, ...rest } = parsed.data
  if (endDate < startDate) return { error: 'The trip cannot end before it starts.' }
  const dates = datesBetween(startDate, addDays(startDate, MAX_TRIP_DAYS - 1)).filter((date) => date <= endDate)
  if (dates.at(-1) !== endDate) return { error: `Choose ${MAX_TRIP_DAYS} days or fewer.` }
  if (rest.days.length !== dates.length) return { error: 'The plan needs one entry for each day of the trip.' }

  const { supabase } = await requireRole()
  const row = { ...rest, start_date: startDate, end_date: endDate, num_pax: guests, budget_rmy: budget }
  const { data, error } = id
    ? await supabase.from('saved_trips').update(row).eq('id', id).select('id').maybeSingle()
    : await supabase.from('saved_trips').insert(row).select('id').maybeSingle()
  if (error) return { error: error.message }
  if (!data) return { error: 'That trip could not be found.' }
  revalidatePath('/trips')
  revalidatePath(`/trips/${data.id}`)
  return { id: data.id }
}

export async function deleteTrip(id: string): Promise<{ error?: string }> {
  if (!uuid.safeParse(id).success) return { error: 'That trip could not be found.' }
  const { supabase } = await requireRole()
  const { error } = await supabase.from('saved_trips').delete().eq('id', id)
  if (error) return { error: error.message }
  revalidatePath('/trips')
  return {}
}

export async function closeTripRequest(requestId: string): Promise<RequestState> {
  if (!uuid.safeParse(requestId).success) return { error: 'That request could not be found.' }
  const supabase = await requireGuest()
  const { error } = await supabase.rpc('close_trip_request', { p_request_id: requestId })
  if (error) return { error: error.message }
  revalidatePath('/trips')
  return { success: 'Request closed.' }
}

export async function acceptTripOffer(offerId: string): Promise<RequestState> {
  if (!uuid.safeParse(offerId).success) return { error: 'That offer could not be found.' }
  const supabase = await requireGuest()
  const { data: conversationId, error } = await supabase.rpc('accept_trip_offer', { p_offer_id: offerId })
  if (error) return { error: error.message }
  updateTag(GUIDES_TAG)
  revalidatePath('/trips')
  redirect(`/messages/${conversationId}`)
}
