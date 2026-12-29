/** Storage bucket for tour package and kampung trail photos. */
export const TOUR_PHOTOS_BUCKET = 'tour-package-photos'
export const MAX_TOUR_PHOTOS = 10

/** Every package keeps its photos in its own folder: <agency id>/<package id>/. */
export function tourPhotoFolder(agencyId: string, packageId: string) {
  return `${agencyId}/${packageId}`
}

/** The public address of a photo in the bucket. */
export function tourPhotoUrl(path: string) {
  const base = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, '')
  return `${base}/storage/v1/object/public/${TOUR_PHOTOS_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`
}
