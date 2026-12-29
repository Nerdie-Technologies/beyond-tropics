import type { AdPlacement } from '@/lib/supabase/database.types'

/** Storage bucket for business logos, covers, gallery photos and advert images. */
export const BUSINESS_PHOTOS_BUCKET = 'business-photos'
export const MAX_BUSINESS_PHOTOS = 12

/** States and federal territories, the same names tour packages use. */
export const MALAYSIA_LOCATIONS = [
  'Johor', 'Kedah', 'Kelantan', 'Kuala Lumpur', 'Labuan', 'Malacca', 'Negeri Sembilan', 'Pahang', 'Penang',
  'Perak', 'Perlis', 'Putrajaya', 'Sabah', 'Sarawak', 'Selangor', 'Terengganu',
]

export const AD_PLACEMENTS: { value: AdPlacement; label: string; detail: string }[] = [
  { value: 'directory_banner', label: 'Directory banner', detail: 'Wide banner at the top of the directory.' },
  { value: 'directory_feed', label: 'Among results', detail: 'A card between the businesses in the directory.' },
  { value: 'business_page', label: 'Business pages', detail: 'A card on every business page.' },
]

export const PRICE_LEVELS = [
  { value: 1, label: '$', detail: 'Budget' },
  { value: 2, label: '$$', detail: 'Moderate' },
  { value: 3, label: '$$$', detail: 'Upscale' },
  { value: 4, label: '$$$$', detail: 'Luxury' },
]

/** Lower-case words joined by hyphens, for addresses such as /directory/kak-yah-nasi-kerabu. */
export function slugify(text: string, maxLength = 80) {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '')
}

/** A wa.me link from a Malaysian number written any common way. */
export function whatsappHref(number: string) {
  let digits = number.replace(/\D/g, '')
  if (!digits) return null
  if (digits.startsWith('0')) digits = `6${digits}`
  return `https://wa.me/${digits}`
}

export function instagramHref(handle: string) {
  const name = handle.trim().replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//i, '').replace(/\/.*$/, '')
  return /^[A-Za-z0-9._]{1,30}$/.test(name) ? { href: `https://www.instagram.com/${name}/`, label: `@${name}` } : null
}

export function mapsHref(name: string, address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${name} ${address}`.trim())}`
}

/** A website address shown without the https:// and trailing slash. */
export function displayUrl(url: string) {
  return url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')
}
