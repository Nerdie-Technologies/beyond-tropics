'use server'

import { revalidatePath, updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { PACKAGES_TAG } from '@/lib/supabase/queries'

export type DashboardActionState = { error?: string; success?: string }
type PackageOwner = { supabase: Awaited<ReturnType<typeof createClient>>; userId: string; role: 'tour_guide' | 'agency' }

const packageSchema = z.object({
  title: z.string().trim().min(3, 'Use a title with at least 3 characters.').max(90),
  description: z.string().trim().max(1200),
  location: z.string().trim().min(2, 'Enter a destination.').max(80),
  basePrice: z.number().finite().min(0).max(100000),
  durationHours: z.number().int().min(1).max(72),
  maxGroupSize: z.number().int().min(1).max(100),
  itinerary: z.array(z.string().trim().min(1).max(120)).max(12),
  coverImageUrl: z.union([z.literal(''), z.string().url()]),
})

async function requirePackageOwner(): Promise<PackageOwner> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (profile?.role !== 'tour_guide' && profile?.role !== 'agency') redirect('/onboarding')
  return { supabase, userId: user.id, role: profile.role }
}

function ownerDashboard(role: PackageOwner['role']) {
  return role === 'agency' ? '/dashboard/agency' : '/dashboard/tour-guide'
}

function parsePackage(formData: FormData) {
  const itinerary = String(formData.get('itinerary') ?? '')
    .split(/\r?\n/)
    .map((stop) => stop.trim())
    .filter(Boolean)

  return packageSchema.safeParse({
    title: formData.get('title'),
    description: formData.get('description') ?? '',
    location: formData.get('location'),
    basePrice: Number(formData.get('basePrice')),
    durationHours: Number(formData.get('durationHours')),
    maxGroupSize: Number(formData.get('maxGroupSize')),
    itinerary,
    coverImageUrl: String(formData.get('coverImageUrl') ?? '').trim(),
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
    cover_image_url: data.coverImageUrl || null,
  }
}

export async function createPackage(
  _previousState: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const owner = await requirePackageOwner()
  const parsed = parsePackage(formData)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the package details.' }

  const ownerFields = owner.role === 'agency'
    ? { tg_id: null, agency_id: owner.userId }
    : { tg_id: owner.userId, agency_id: null }
  const { error } = await owner.supabase.from('tour_packages').insert({
    ...toPackageRow(parsed.data),
    ...ownerFields,
  })

  if (error) return { error: error.message }
  revalidatePath(ownerDashboard(owner.role))
  updateTag(PACKAGES_TAG)
  return { success: 'Package created.' }
}

export async function updatePackage(
  _previousState: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const owner = await requirePackageOwner()
  const packageId = String(formData.get('packageId') ?? '')
  if (!z.string().uuid().safeParse(packageId).success) return { error: 'Invalid package.' }
  const parsed = parsePackage(formData)
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? 'Check the package details.' }

  let query = owner.supabase.from('tour_packages').update(toPackageRow(parsed.data)).eq('id', packageId)
  query = owner.role === 'agency'
    ? query.eq('agency_id', owner.userId)
    : query.eq('tg_id', owner.userId)
  const { data, error } = await query.select('id').maybeSingle()

  if (error) return { error: error.message }
  if (!data) return { error: 'Package not found or you do not have permission to change it.' }
  revalidatePath(ownerDashboard(owner.role))
  updateTag(PACKAGES_TAG)
  return { success: 'Package updated.' }
}

export async function deletePackage(
  _previousState: DashboardActionState,
  formData: FormData,
): Promise<DashboardActionState> {
  const owner = await requirePackageOwner()
  const packageId = String(formData.get('packageId') ?? '')
  if (!z.string().uuid().safeParse(packageId).success) return { error: 'Invalid package.' }

  let query = owner.supabase.from('tour_packages').delete().eq('id', packageId)
  query = owner.role === 'agency'
    ? query.eq('agency_id', owner.userId)
    : query.eq('tg_id', owner.userId)
  const { data, error } = await query.select('id').maybeSingle()

  if (error) {
    if (error.code === '23503') return { error: 'This package has bookings and cannot be deleted. Pause it instead.' }
    return { error: error.message }
  }
  if (!data) return { error: 'Package not found or you do not have permission to delete it.' }
  revalidatePath(ownerDashboard(owner.role))
  updateTag(PACKAGES_TAG)
  return { success: 'Package deleted.' }
}

export async function setPackageActive(packageId: string, isActive: boolean) {
  const owner = await requirePackageOwner()
  if (!z.string().uuid().safeParse(packageId).success) throw new Error('Invalid package.')

  let query = owner.supabase.from('tour_packages').update({ is_active: isActive }).eq('id', packageId)
  query = owner.role === 'agency'
    ? query.eq('agency_id', owner.userId)
    : query.eq('tg_id', owner.userId)
  const { error } = await query
  if (error) throw new Error(error.message)
  revalidatePath(ownerDashboard(owner.role))
  updateTag(PACKAGES_TAG)
}
