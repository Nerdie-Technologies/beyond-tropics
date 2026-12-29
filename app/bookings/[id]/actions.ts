'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { STORIES_TAG } from '@/lib/supabase/stories'
import { createClient } from '@/lib/supabase/server'
import type { StoryVisibility } from '@/lib/trip-types'

export type ActionResult = { error?: string }

const uuid = z.string().uuid()
const NOT_FOUND = 'That could not be found. Refresh the page and try again.'
const DENIED = 'You cannot change this trip.'

// Who may do what is decided by the database (booking_role and its policies).
async function signedIn() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')
  return supabase
}

const stopSchema = z.object({
  day: z.number().int().min(1, 'Choose a day of the trip.').max(31, 'Choose a day of the trip.'),
  time: z.union([z.literal('').transform(() => null), z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter a time such as 09:30.')]),
  name: z.string().trim().min(2, 'Give the stop a name.').max(120, 'Keep the name under 120 characters.'),
  note: z.string().trim().max(500, 'Keep the note under 500 characters.'),
  kind: z.enum(['place', 'food', 'prayer', 'stay', 'transport']),
  halal: z.boolean(),
})
export type StopInput = z.input<typeof stopSchema>

/** Adds a stop, or a guest's suggestion for one; changes it when `stopId` is given. */
export async function saveStop(bookingId: string, stopId: string | null, input: StopInput, suggest: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(bookingId).success || (stopId !== null && !uuid.safeParse(stopId).success)) return { error: NOT_FOUND }
  const parsed = stopSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the stop.' }
  const { time, halal, ...stop } = parsed.data
  const row = { ...stop, start_time: time, halal: halal && stop.kind === 'food' }
  const supabase = await signedIn()
  const { data, error } = stopId
    ? await supabase.from('booking_stops').update(row).eq('id', stopId).eq('booking_id', bookingId).select('id')
    : await supabase.from('booking_stops').insert({ ...row, booking_id: bookingId, status: suggest ? 'suggested' : 'planned' }).select('id')
  if (error) return { error: error.code === '42501' ? DENIED : error.message }
  if (!data?.length) return { error: NOT_FOUND }
  revalidatePath(`/bookings/${bookingId}`)
  return {}
}

export async function answerSuggestion(bookingId: string, stopId: string, accept: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(bookingId).success || !uuid.safeParse(stopId).success) return { error: NOT_FOUND }
  const supabase = await signedIn()
  const { data, error } = await supabase.from('booking_stops').update({ status: accept ? 'planned' : 'declined' }).eq('id', stopId).eq('booking_id', bookingId).select('id')
  if (error) return { error: error.message }
  if (!data?.length) return { error: NOT_FOUND }
  revalidatePath(`/bookings/${bookingId}`)
  return {}
}

export async function deleteStop(bookingId: string, stopId: string): Promise<ActionResult> {
  if (!uuid.safeParse(bookingId).success || !uuid.safeParse(stopId).success) return { error: NOT_FOUND }
  const supabase = await signedIn()
  const { data, error } = await supabase.from('booking_stops').delete().eq('id', stopId).eq('booking_id', bookingId).select('id')
  if (error) return { error: error.message }
  if (!data?.length) return { error: NOT_FOUND }
  revalidatePath(`/bookings/${bookingId}`)
  return {}
}

export async function requestDeposit(bookingId: string, amount: number, dueDate: string, note: string): Promise<ActionResult> {
  const parsed = z.object({
    bookingId: uuid,
    amount: z.number('Enter the amount.').positive('Enter an amount above zero.').max(1_000_000),
    dueDate: z.union([z.literal('').transform(() => null), z.string().date('Choose a due date.')]),
    note: z.string().trim().max(300, 'Keep the note under 300 characters.'),
  }).safeParse({ bookingId, amount, dueDate, note })
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the amount.' }
  const supabase = await signedIn()
  const { error } = await supabase.rpc('request_deposit', { p_booking_id: bookingId, p_amount: parsed.data.amount, p_due_date: parsed.data.dueDate, p_note: parsed.data.note })
  if (error) return { error: error.message }
  revalidatePath(`/bookings/${bookingId}`)
  return {}
}

export async function submitDeposit(bookingId: string, depositId: string, reference: string): Promise<ActionResult> {
  const parsed = z.string().trim().min(3, 'Enter the reference from your bank.').max(60, 'Keep the reference under 60 characters.').safeParse(reference)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message }
  if (!uuid.safeParse(depositId).success) return { error: NOT_FOUND }
  const supabase = await signedIn()
  const { error } = await supabase.rpc('submit_deposit', { p_deposit_id: depositId, p_reference: parsed.data })
  if (error) return { error: error.message }
  revalidatePath(`/bookings/${bookingId}`)
  return {}
}

export async function answerDeposit(bookingId: string, depositId: string, status: 'paid' | 'requested' | 'cancelled', note = ''): Promise<ActionResult> {
  if (!uuid.safeParse(depositId).success) return { error: NOT_FOUND }
  const supabase = await signedIn()
  const { error } = await supabase.rpc('answer_deposit', { p_deposit_id: depositId, p_status: status, p_note: note.trim().slice(0, 300) })
  if (error) return { error: error.message }
  revalidatePath(`/bookings/${bookingId}`)
  return {}
}

export async function setGroupTrip(bookingId: string, open: boolean, spots: number, note: string): Promise<ActionResult> {
  if (!uuid.safeParse(bookingId).success) return { error: NOT_FOUND }
  if (open && !z.number().int().min(1).max(20).safeParse(spots).success) return { error: 'Choose between 1 and 20 spots.' }
  if (note.length > 300) return { error: 'Keep the note under 300 characters.' }
  const supabase = await signedIn()
  const { error } = await supabase.rpc('set_group_trip', { p_booking_id: bookingId, p_open: open, p_spots: open ? spots : null, p_note: note })
  if (error) return { error: error.message }
  revalidatePath(`/bookings/${bookingId}`)
  revalidatePath('/groups')
  return {}
}

export async function answerGroupTrip(bookingId: string, agree: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(bookingId).success) return { error: NOT_FOUND }
  const supabase = await signedIn()
  const { error } = await supabase.rpc('answer_group_trip', { p_booking_id: bookingId, p_agree: agree })
  if (error) return { error: error.message }
  revalidatePath(`/bookings/${bookingId}`)
  return {}
}

/** Gives the story an id, so its photos have somewhere to go. */
export async function startStory(bookingId: string): Promise<{ id?: string; error?: string }> {
  if (!uuid.safeParse(bookingId).success) return { error: NOT_FOUND }
  const supabase = await signedIn()
  const { data, error } = await supabase.rpc('start_trip_story', { p_booking_id: bookingId })
  return error ? { error: error.message } : { id: data }
}

const storySchema = z.object({
  authorName: z.string().trim().min(2, 'Enter the name to show on the story.').max(40, 'Keep the name under 40 characters.'),
  title: z.string().trim().min(3, 'Give the story a title.').max(90, 'Keep the title under 90 characters.'),
  body: z.string().trim().max(3000, 'Keep the story under 3,000 characters.'),
  photos: z.array(z.string().max(120)).max(10, 'A story can have 10 photos.'),
  showStops: z.boolean(),
  visibility: z.enum(['private', 'link', 'public']) satisfies z.ZodType<StoryVisibility>,
})
export type StoryInput = z.infer<typeof storySchema>

export async function saveStory(bookingId: string, storyId: string, input: StoryInput): Promise<ActionResult> {
  if (!uuid.safeParse(storyId).success) return { error: NOT_FOUND }
  const parsed = storySchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the story.' }
  const story = parsed.data
  const supabase = await signedIn()
  const { error } = await supabase.rpc('save_trip_story', {
    p_story_id: storyId, p_author_name: story.authorName, p_title: story.title, p_body: story.body,
    p_photos: story.photos, p_show_stops: story.showStops, p_visibility: story.visibility,
  })
  if (error) return { error: error.message }
  updateTag(STORIES_TAG)
  revalidatePath(`/bookings/${bookingId}/story`)
  return {}
}

export async function deleteStory(bookingId: string, storyId: string): Promise<ActionResult> {
  if (!uuid.safeParse(storyId).success) return { error: NOT_FOUND }
  const supabase = await signedIn()
  // The files go first: only the owner of an existing story may remove them.
  const { data: files } = await supabase.storage.from('trip-stories').list(storyId, { limit: 100 })
  if (files?.length) {
    const { error } = await supabase.storage.from('trip-stories').remove(files.map((file) => `${storyId}/${file.name}`))
    if (error) return { error: 'The photos could not be deleted. Try again.' }
  }
  const { error } = await supabase.from('trip_stories').delete().eq('id', storyId)
  if (error) return { error: error.message }
  updateTag(STORIES_TAG)
  revalidatePath(`/bookings/${bookingId}/story`)
  return {}
}
