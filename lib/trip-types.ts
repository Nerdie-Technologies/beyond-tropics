import type { BookingStatus } from '@/lib/supabase/database.types'

/** Who the viewer is on a booking: booked it, runs it, guides it for an agency, or joined the group. */
export type BookingRole = 'guest' | 'host' | 'guide' | 'member'
export type StopKind = 'place' | 'food' | 'prayer' | 'stay' | 'transport'
export type StopStatus = 'planned' | 'suggested' | 'declined'
export type DepositStatus = 'requested' | 'submitted' | 'paid' | 'cancelled'
export type StoryVisibility = 'private' | 'link' | 'public'
export type GroupRequestStatus = 'pending' | 'accepted' | 'declined' | 'withdrawn' | 'left'

export type TrailDay = { title: string; village: string; homestay: string; guideId: string | null; activities: string }

/** What booking_trip() returns. */
export type BookingTrip = {
  id: string
  role: BookingRole
  title: string
  date: string
  guests: number
  status: BookingStatus
  location: string
  days: number
  /** Only for the person who booked and the host. */
  price: number | null
  priceEach: number | null
  packageId: string | null
  maxGuests: number | null
  hostId: string
  hostKind: 'agency' | 'guide'
  hostName: string | null
  guide: { id: string; name: string | null; avatarUrl: string | null } | null
  conversationId: string | null
  muslimFriendly: boolean
  group: { spots: number; note: string; status: 'waiting' | 'open' | 'declined' | 'closed' } | null
}

export type GroupTripRow = {
  booking_id: string
  title: string
  location: string
  trip_date: string
  guests: number
  spots: number
  price_each: number
  price_is_shared: boolean
  note: string
  host_name: string | null
  display_name: string
  intro: string
  avatar_url: string | null
  muslim_friendly: boolean
  request_status: GroupRequestStatus | null
}

export type GroupTraveller = {
  id: string
  display_name: string
  intro: string
  destinations: string
  date_from: string | null
  date_to: string | null
  country: string | null
  avatar_url: string | null
}

export type GroupRequestRow = {
  id: string
  booking_id: string
  kind: 'join' | 'invite'
  pax: number
  message: string
  status: GroupRequestStatus
  title: string
  trip_date: string
  price_each: number
  is_my_trip: boolean
  needs_answer: boolean
  other_name: string | null
  other_intro: string | null
  conversation_id: string | null
  updated_at: string
}

export type BadgeCheck = {
  guideId: string
  name: string | null
  avatarUrl: string | null
  languages: string[]
  licenseEnd: string
  rating: number
  reviews: number
  valid: boolean
  /** The viewer's own trips, nearest to today first. */
  trips: { id: string; title: string; date: string; isThisGuide: boolean; guideName: string | null }[]
}

export type StoryRow = {
  id: string
  author_name: string
  title: string
  body: string
  photos: string[]
  stops: string[]
  location: string
  trip_date: string
  host_id: string | null
  host_kind: 'guide' | 'agency' | null
  host_name: string | null
  visibility: StoryVisibility
  created_at: string
}

/** 28 Dec 2026 */
const dayFormat = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
export const formatDate = (date: string) => dayFormat.format(new Date(`${date}T00:00:00Z`))
const ringgit = new Intl.NumberFormat('en-MY', { maximumFractionDigits: 2 })
export const formatRinggit = (amount: number) => `RM ${ringgit.format(amount)}`
export const countGuests = (count: number) => `${count} ${count === 1 ? 'guest' : 'guests'}`
