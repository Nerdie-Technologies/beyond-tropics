'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'

type Result = { error?: string }
const uuid = z.string().uuid()
const message = z.string().trim().max(500, 'Keep the message under 500 characters.')
const optionalDate = z.union([z.literal('').transform(() => null), z.string().date('Check the dates.')])

async function signedIn() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=%2Fgroups')
  return { supabase, userId: user.id }
}

const profileSchema = z.object({
  isOpen: z.boolean(),
  showPhoto: z.boolean(),
  displayName: z.string().trim().min(2, 'Enter the name other guests will see.').max(40, 'Keep the name under 40 characters.'),
  intro: z.string().trim().max(300, 'Keep the introduction under 300 characters.'),
  destinations: z.string().trim().max(120, 'Keep the destinations under 120 characters.'),
  dateFrom: optionalDate,
  dateTo: optionalDate,
}).refine((profile) => !profile.dateFrom || !profile.dateTo || profile.dateTo >= profile.dateFrom, 'The last date is before the first.')
export type GroupProfileInput = z.input<typeof profileSchema>

export async function saveGroupProfile(input: GroupProfileInput): Promise<Result> {
  const parsed = profileSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check your group profile.' }
  const profile = parsed.data
  const { supabase, userId } = await signedIn()
  const row = { is_open: profile.isOpen, show_photo: profile.showPhoto, display_name: profile.displayName, intro: profile.intro, destinations: profile.destinations, date_from: profile.dateFrom, date_to: profile.dateTo }
  const { data, error: updateError } = await supabase.from('group_profiles').update(row).eq('user_id', userId).select('id')
  const error = updateError ?? (data?.length ? null : (await supabase.from('group_profiles').insert(row)).error)
  if (error) return { error: error.code === '42501' ? 'You must be 18 or older, with a completed guest profile, to open yourself to other guests.' : error.message }
  revalidatePath('/groups')
  return {}
}

export async function requestToJoin(bookingId: string, pax: number, text: string): Promise<Result> {
  const parsed = z.object({ bookingId: uuid, pax: z.number().int().min(1, 'Choose at least one person.').max(10, 'Ask for 10 people or fewer.'), text: message }).safeParse({ bookingId, pax, text })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check your request.' }
  const { supabase } = await signedIn()
  const { error } = await supabase.rpc('request_to_join', { p_booking_id: bookingId, p_pax: pax, p_message: parsed.data.text })
  if (error) return { error: error.message }
  revalidatePath('/groups')
  return {}
}

export async function inviteTraveller(profileId: string, bookingId: string, text: string): Promise<Result> {
  const parsed = z.object({ profileId: uuid, bookingId: uuid, text: message }).safeParse({ profileId, bookingId, text })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check your invitation.' }
  const { supabase } = await signedIn()
  const { error } = await supabase.rpc('invite_to_group', { p_profile_id: profileId, p_booking_id: bookingId, p_message: parsed.data.text })
  if (error) return { error: error.message }
  revalidatePath('/groups')
  return {}
}

export async function answerGroupRequest(requestId: string, accept: boolean): Promise<Result> {
  if (!uuid.safeParse(requestId).success) return { error: 'That request could not be found.' }
  const { supabase } = await signedIn()
  const { data: conversationId, error } = await supabase.rpc('answer_group_request', { p_request_id: requestId, p_accept: accept })
  if (error) return { error: error.message }
  revalidatePath('/groups')
  if (conversationId) redirect(`/messages/${conversationId}`)
  return {}
}

/** Takes back a request, leaves a trip, or removes someone from yours. */
export async function endGroupRequest(requestId: string): Promise<Result> {
  if (!uuid.safeParse(requestId).success) return { error: 'That request could not be found.' }
  const { supabase } = await signedIn()
  const { error } = await supabase.rpc('end_group_request', { p_request_id: requestId })
  if (error) return { error: error.message }
  revalidatePath('/groups')
  return {}
}
