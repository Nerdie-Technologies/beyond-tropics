'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { PACKAGES_TAG } from '@/lib/supabase/queries'
import { MAX_TOUR_PHOTOS, TOUR_PHOTOS_BUCKET, tourPhotoFolder, tourPhotoUrl } from '@/lib/tour-photos'

export type DashboardActionState = { error?: string; success?: string }

const trailDaySchema = z.object({
  title: z.string().trim().min(2, 'Say what each day is about.').max(90),
  village: z.string().trim().min(2, 'Enter the village for each day.').max(80),
  homestay: z.string().trim().max(90),
  guideId: z.string().uuid().nullable(),
  activities: z.string().trim().max(500),
})

const packageSchema = z.object({
  title: z.string().trim().min(3, 'Use a title with at least 3 characters.').max(90),
  description: z.string().trim().max(1200),
  location: z.string().trim().min(2, 'Enter a destination.').max(80),
  basePrice: z.number().finite().min(0).max(100000),
  durationHours: z.number().int().min(1).max(14 * 24),
  maxGroupSize: z.number().int().min(1).max(100),
  itinerary: z.array(z.string().trim().min(1).max(120)).max(12),
  coverImageUrl: z.union([z.literal(''), z.string().url()]),
  kind: z.enum(['tour', 'trail']),
  trailDays: z.array(trailDaySchema).max(14, 'A trail can have up to 14 days.'),
  muslimFriendly: z.boolean(),
  hadPhotos: z.boolean(),
  photos: z.array(z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[A-Za-z0-9_-]+\.(?:jpg|jpeg|png|webp)$/, 'A photo could not be saved. Remove it and add it again.')).max(MAX_TOUR_PHOTOS, `A package can have up to ${MAX_TOUR_PHOTOS} photos.`),
}).refine((data) => data.kind === 'trail' || data.durationHours <= 72, 'A tour can last up to 72 hours. For longer trips, add a kampung trail.')
  .refine((data) => data.kind === 'tour' || data.trailDays.length >= 2, 'A trail needs at least 2 days.')

async function requireAgency() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.role !== 'agency') redirect('/onboarding')
  return { supabase, agencyId: user.id }
}

type Owner = Awaited<ReturnType<typeof requireAgency>>

/** Every photo must sit in this package's own folder. */
function photosBelongTo(photos: string[], agencyId: string, packageId: string) {
  const folder = `${tourPhotoFolder(agencyId, packageId)}/`
  return photos.every((path) => path.startsWith(folder))
}

/** Deletes files in the package's folder that the package no longer shows. */
async function sweepPhotos(owner: Owner, packageId: string, keep: string[]) {
  const folder = tourPhotoFolder(owner.agencyId, packageId)
  const storage = owner.supabase.storage.from(TOUR_PHOTOS_BUCKET)
  const { data: files } = await storage.list(folder, { limit: 1000 })
  const kept = new Set(keep)
  const gone = (files ?? []).map((file) => `${folder}/${file.name}`).filter((path) => !kept.has(path))
  if (gone.length) await storage.remove(gone)
}

function parsePackage(formData: FormData) {
  const itinerary = String(formData.get('itinerary') ?? '')
    .split(/\r?\n/)
    .map((stop) => stop.trim())
    .filter(Boolean)

  const kind = formData.get('kind') === 'trail' ? 'trail' : 'tour'
  let trailDays: unknown = []
  if (kind === 'trail') {
    try {
      trailDays = JSON.parse(String(formData.get('trailDays')))
    } catch {
      trailDays = null
    }
  }

  let photos: unknown = []
  try {
    photos = JSON.parse(String(formData.get('photos') ?? '[]'))
  } catch {
    photos = null
  }

  return packageSchema.safeParse({
    title: formData.get('title'),
    description: formData.get('description') ?? '',
    location: formData.get('location'),
    basePrice: Number(formData.get('basePrice')),
    durationHours: kind === 'trail' ? Math.max(1, Array.isArray(trailDays) ? trailDays.length : 1) * 24 : Number(formData.get('durationHours')),
    maxGroupSize: Number(formData.get('maxGroupSize')),
    itinerary,
    coverImageUrl: String(formData.get('coverImageUrl') ?? '').trim(),
    kind,
    trailDays,
    muslimFriendly: formData.has('muslimFriendly'),
    hadPhotos: formData.get('hadPhotos') === '1',
    photos,
  })
}

function toPackageRow(data: z.infer<typeof packageSchema>) {
  return {
    title: data.title,
    description: data.description || null,
    location: data.location,
    base_price_rmy: data.basePrice,
    duration_hours: data.durationHours,
    max_group_size: data.maxGroupSize,
    itinerary_summary: data.itinerary.map((name) => ({ name })),
    // The first uploaded photo is the cover. Without photos, a pasted link still works.
    cover_image_url: data.photos[0] ? tourPhotoUrl(data.photos[0]) : data.coverImageUrl || null,
    // Written only when there is something to change, so packages without photos save the same way as before.
    ...(data.photos.length || data.hadPhotos ? { photos: data.photos } : {}),
    kind: data.kind,
    trail_days: data.trailDays,
    muslim_friendly: data.muslimFriendly,
  }
}

export async function createPackage(
  _previousState: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const owner = await requireAgency()
  const packageId = String(formData.get('packageId') ?? '')
  if (!z.string().uuid().safeParse(packageId).success) return { error: 'Close this form, open it again and try once more.' }
  const parsed = parsePackage(formData)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the package details.' }
  if (!photosBelongTo(parsed.data.photos, owner.agencyId, packageId)) return { error: 'A photo could not be saved. Remove it and add it again.' }

  const { error } = await owner.supabase.from('tour_packages').insert({
    ...toPackageRow(parsed.data),
    id: packageId,
    agency_id: owner.agencyId,
  })

  if (error) return { error: error.code === '23505' ? 'This package was already created. Close the form to see it.' : error.message }
  await sweepPhotos(owner, packageId, parsed.data.photos)
  revalidatePath('/dashboard/agency')
  updateTag(PACKAGES_TAG)
  return { success: 'Package created.' }
}

export async function updatePackage(
  _previousState: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const owner = await requireAgency()
  const packageId = String(formData.get('packageId') ?? '')
  if (!z.string().uuid().safeParse(packageId).success) return { error: 'Invalid package.' }
  const parsed = parsePackage(formData)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the package details.' }
  if (!photosBelongTo(parsed.data.photos, owner.agencyId, packageId)) return { error: 'A photo could not be saved. Remove it and add it again.' }

  const query = owner.supabase.from('tour_packages').update(toPackageRow(parsed.data)).eq('id', packageId).eq('agency_id', owner.agencyId)
  const { data, error } = await query.select('id').maybeSingle()

  if (error) return { error: error.message }
  if (!data) return { error: 'Package not found or you do not have permission to change it.' }
  await sweepPhotos(owner, packageId, parsed.data.photos)
  revalidatePath('/dashboard/agency')
  updateTag(PACKAGES_TAG)
  return { success: 'Package updated.' }
}

export async function deletePackage(
  _previousState: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const owner = await requireAgency()
  const packageId = String(formData.get('packageId') ?? '')
  if (!z.string().uuid().safeParse(packageId).success) return { error: 'Invalid package.' }

  const query = owner.supabase.from('tour_packages').delete().eq('id', packageId).eq('agency_id', owner.agencyId)
  const { data, error } = await query.select('id').maybeSingle()

  if (error) {
    if (error.code === '23503') return { error: 'This package has bookings and cannot be deleted. Pause it instead.' }
    return { error: error.message }
  }
  if (!data) return { error: 'Package not found or you do not have permission to delete it.' }
  await sweepPhotos(owner, packageId, [])
  revalidatePath('/dashboard/agency')
  updateTag(PACKAGES_TAG)
  return { success: 'Package deleted.' }
}

export async function setPackageActive(packageId: string, isActive: boolean) {
  const owner = await requireAgency()
  if (!z.string().uuid().safeParse(packageId).success) throw new Error('Invalid package.')

  const query = owner.supabase.from('tour_packages').update({ is_active: isActive }).eq('id', packageId).eq('agency_id', owner.agencyId)
  const { error } = await query
  if (error) throw new Error(error.message)
  revalidatePath('/dashboard/agency')
  updateTag(PACKAGES_TAG)
}

/** Deletes photos uploaded for a new package that was never created. */
export async function discardDraftPhotos(packageId: string) {
  const owner = await requireAgency()
  if (!z.string().uuid().safeParse(packageId).success) return
  const { data } = await owner.supabase.from('tour_packages').select('id').eq('id', packageId).maybeSingle()
  if (data) return
  await sweepPhotos(owner, packageId, [])
}
