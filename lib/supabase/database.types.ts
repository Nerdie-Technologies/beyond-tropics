// Hand-written types for the tables and functions used by the application.
// Regenerate from Supabase before adding more database features.

import type { RateUnit, Service } from '@/lib/guide-rates'
import type { SavedDay } from '@/lib/saved-trips'
import type { ContentKind, ContentRole, ContentStatus } from '@/lib/content/kinds'
import type { BadgeCheck, BookingTrip, DepositStatus, GroupRequestRow, GroupTraveller, GroupTripRow, StopKind, StopStatus, StoryRow, StoryVisibility, TrailDay } from '@/lib/trip-types'

export type UserRole = 'explorer' | 'tour_guide' | 'agency' | 'admin'
export type EmploymentType = 'part_time' | 'full_time'
export type VerificationStatus = 'pending' | 'verified' | 'rejected'
export type TravelStyle = 'solo' | 'group' | 'family' | 'couple'
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled'
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded'
export type AccountStatus = 'active' | 'suspended' | 'banned'
export type AgencyApplicationStatus = 'pending' | 'approved' | 'rejected'

export type MessageKind = 'text' | 'voice' | 'file' | 'image' | 'cloud'
export type ConversationCloseReason = 'trip_completed' | 'trip_cancelled' | 'host' | 'admin'
export type StatusBackground = 'leaf' | 'clay' | 'coral' | 'forest' | 'ink'
export type StatusFeedRow = {
  id: string; author_id: string; author_name: string; avatar_url: string | null; kind: 'text' | 'photo'; body: string
  background: StatusBackground; photo_path: string | null; created_at: string; expires_at: string; seen: boolean; view_count: number | null
}
export type WikiCategory = 'cultural' | 'economic' | 'political' | 'culinary' | 'religion' | 'architecture' | 'lore' | 'directions'
/** Every wiki entry is for tour guides (migration 031). */
export type WikiAudience = 'guides'
export type WikiStatus = 'draft' | 'review' | 'published' | 'archived'
export type WikiLink = { label: string; url: string; kind: 'map' | 'video' | 'link' }
export type WikiEntryFields = {
  slug: string; category: WikiCategory; audience: WikiAudience; title: string; summary: string; body: string
  place: string; state: string; links: WikiLink[]
}
export type GuideNoteFields = {
  kind: 'note' | 'link'; title: string; body: string; url: string | null; preview_title: string; preview_description: string
  preview_image: string | null; preview_site: string; tags: string[]; pinned: boolean
}
export type SharedNoteRow = {
  id: string; owner_name: string; kind: 'note' | 'link'; title: string; body: string; url: string | null; preview_title: string
  preview_description: string; preview_image: string | null; preview_site: string; updated_at: string
}

export type AdPlacement = 'directory_banner' | 'directory_feed' | 'business_page'
export type ContactTopic = 'general' | 'booking' | 'guide' | 'agency' | 'partnership' | 'privacy' | 'other'

/** The columns of a directory listing that administrators write. */
export type BusinessFields = {
  slug: string
  name: string
  category_id: string | null
  tagline: string
  description: string
  location: string
  area: string
  address: string
  phone: string
  whatsapp: string
  email: string
  website: string
  instagram: string
  opening_hours: string
  price_level: number | null
  muslim_friendly: boolean
  logo_path: string | null
  cover_path: string | null
  photos: string[]
  is_published: boolean
}

/** The columns of a directory advert that administrators write. */
export type DirectoryAdFields = {
  placement: AdPlacement
  title: string
  body: string
  cta_label: string
  business_id: string | null
  link_url: string
  image_path: string | null
  starts_on: string
  ends_on: string | null
  is_active: boolean
  position: number
  advertiser: string
  note: string
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          role: UserRole
          full_name: string | null
          avatar_url: string | null
          avatar_path: string | null
          phone: string | null
          account_status: AccountStatus
          status_reason: string | null
          status_updated_at: string
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['profiles']['Row']> & { id: string }
        Update: Partial<Database['public']['Tables']['profiles']['Row']>
        Relationships: []
      }
      tour_guides: {
        Row: {
          id: string
          ic_number_encrypted: Uint8Array | null
          age: number | null
          tg_license_number: string
          badge_languages: string[]
          employment_type: EmploymentType
          target_markets: string[]
          bio: string | null
          verification_status: VerificationStatus
          average_rating: number
          total_reviews: number
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['tour_guides']['Row']> & { id: string }
        Update: Partial<Database['public']['Tables']['tour_guides']['Row']>
        Relationships: []
      }
      explorers: {
        Row: {
          id: string
          age: number | null
          country: string | null
          travel_style: TravelStyle | null
          planned_visit_date: string | null
          search_destinations: string[]
          group_age_range: string | null
          group_type: 'individual' | 'group'
          dietary_requirements: string | null
          special_requirements: string | null
          budget_per_person_rmy: number | null
          num_pax: number
          muslim_friendly: boolean
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['explorers']['Row']> & { id: string }
        Update: Partial<Database['public']['Tables']['explorers']['Row']>
        Relationships: []
      }
      tour_packages: {
        Row: {
          id: string
          tg_id: string | null
          agency_id: string | null
          title: string
          description: string | null
          location: string
          base_price_rmy: number
          duration_hours: number
          max_group_size: number
          itinerary_summary: unknown
          cover_image_url: string | null
          photos: string[]
          is_active: boolean
          kind: 'tour' | 'trail'
          trail_days: TrailDay[]
          muslim_friendly: boolean
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['tour_packages']['Row']> & {
          title: string
          location: string
        }
        Update: Partial<Database['public']['Tables']['tour_packages']['Row']>
        Relationships: []
      }
      tour_guide_availability: {
        Row: {
          id: string
          tg_id: string
          available_date: string
          is_available: boolean
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['tour_guide_availability']['Row']> & {
          tg_id: string
          available_date: string
        }
        Update: Partial<Database['public']['Tables']['tour_guide_availability']['Row']>
        Relationships: []
      }
      agencies: {
        Row: {
          id: string
          agency_name: string
          registration_number: string | null
          company_bio: string
          application_status: AgencyApplicationStatus
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['agencies']['Row']> & { id: string; agency_name: string }
        Update: Partial<Database['public']['Tables']['agencies']['Row']>
        Relationships: []
      }
      agency_recommendations: {
        Row: { id: string; agency_id: string; recommender_id: string; created_at: string }
        Insert: Partial<Database['public']['Tables']['agency_recommendations']['Row']> & { agency_id: string; recommender_id: string }
        Update: Partial<Database['public']['Tables']['agency_recommendations']['Row']>
        Relationships: []
      }
      agency_guide_requests: {
        Row: {
          id: string
          agency_id: string
          tour_guide_id: string
          package_id: string | null
          start_date: string
          end_date: string
          guest_count: number
          message: string
          offered_rate_rmy: number | null
          status: 'pending' | 'accepted' | 'declined' | 'cancelled'
          booking_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['agency_guide_requests']['Row']> & {
          agency_id: string
          tour_guide_id: string
          start_date: string
          end_date: string
        }
        Update: Partial<Database['public']['Tables']['agency_guide_requests']['Row']>
        Relationships: []
      }
      guide_rates: {
        Row: {
          id: string
          tour_guide_id: string
          service: Service
          label: string
          price_rmy: number
          unit: RateUnit
          note: string
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['guide_rates']['Row']> & { service: Service; price_rmy: number; unit: RateUnit }
        Update: Partial<Database['public']['Tables']['guide_rates']['Row']>
        Relationships: []
      }
      trip_requests: {
        // explorer_id is not readable through the API.
        Row: {
          id: string
          guide_id: string | null
          title: string
          destination: string
          details: string
          start_date: string
          end_date: string
          num_pax: number
          budget_rmy: number | null
          status: 'open' | 'booked' | 'closed'
          booking_id: string | null
          created_at: string
          updated_at: string
        }
        Insert: { guide_id?: string | null; title: string; destination: string; details?: string; start_date: string; end_date: string; num_pax: number; budget_rmy?: number | null }
        Update: Record<string, never>
        Relationships: []
      }
      saved_trips: {
        Row: {
          id: string
          user_id: string
          title: string
          destination: string
          summary: string
          start_date: string
          end_date: string
          num_pax: number
          budget_rmy: number | null
          days: SavedDay[]
          created_at: string
          updated_at: string
        }
        Insert: Omit<Database['public']['Tables']['saved_trips']['Row'], 'id' | 'user_id' | 'created_at' | 'updated_at'>
        Update: Partial<Database['public']['Tables']['saved_trips']['Insert']>
        Relationships: []
      }
      trip_offers: {
        Row: { id: string; request_id: string; host_id: string; price_rmy: number; message: string; status: 'pending' | 'accepted' | 'declined' | 'withdrawn'; created_at: string; updated_at: string }
        Insert: Record<string, never>
        Update: Record<string, never>
        Relationships: []
      }
      guide_past_jobs: {
        Row: {
          id: string
          tour_guide_id: string
          title: string
          job_date: string
          location: string
          client_name: string
          guest_count: number | null
          earnings_rmy: number
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['guide_past_jobs']['Row']> & {
          tour_guide_id: string
          title: string
          job_date: string
          earnings_rmy: number
        }
        Update: Partial<Database['public']['Tables']['guide_past_jobs']['Row']>
        Relationships: []
      }
      guide_certifications: {
        Row: {
          id: string
          tour_guide_id: string
          name: string
          issuer: string
          reference_number: string
          issued_on: string | null
          expires_on: string | null
          remind_days_before: number
          notes: string
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['guide_certifications']['Row']> & {
          tour_guide_id: string
          name: string
        }
        Update: Partial<Database['public']['Tables']['guide_certifications']['Row']>
        Relationships: []
      }
      guide_recommendations: {
        Row: { tour_guide_id: string; recommender_id: string; created_at: string }
        Insert: { tour_guide_id: string; recommender_id: string; created_at?: string }
        Update: Partial<Database['public']['Tables']['guide_recommendations']['Row']>
        Relationships: []
      }
      bookings: {
        Row: {
          id: string
          package_id: string | null
          title: string | null
          explorer_id: string
          tg_id: string | null
          agency_id: string | null
          booking_date: string
          num_pax: number
          total_price_rmy: number
          platform_commission_rmy: number
          tg_payout_rmy: number
          status: BookingStatus
          payment_status: PaymentStatus
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['bookings']['Row']> & {
          package_id: string
          explorer_id: string
          booking_date: string
          num_pax: number
        }
        Update: Partial<Database['public']['Tables']['bookings']['Row']>
        Relationships: []
      }
      conversations: {
        Row: {
          id: string; booking_id: string; title: string; created_by: string; created_at: string; updated_at: string
          closed_at: string | null; closed_by: string | null; close_reason: ConversationCloseReason | null
          reopened_at: string | null; reopened_for_booking_id: string | null
        }
        Insert: Partial<Database['public']['Tables']['conversations']['Row']> & { booking_id: string; created_by: string }
        Update: Partial<Database['public']['Tables']['conversations']['Row']>
        Relationships: []
      }
      conversation_participants: {
        Row: { conversation_id: string; user_id: string; participant_role: 'explorer' | 'tour_guide' | 'agency'; joined_at: string }
        Insert: { conversation_id: string; user_id: string; participant_role: 'explorer' | 'tour_guide' | 'agency'; joined_at?: string }
        Update: Partial<Database['public']['Tables']['conversation_participants']['Row']>
        Relationships: []
      }
      messages: {
        Row: {
          id: string; conversation_id: string; sender_id: string; body: string; created_at: string
          kind: MessageKind; reply_to_id: string | null; attachment_path: string | null; attachment_name: string | null
          attachment_type: string | null; attachment_size: number | null; duration_ms: number | null; link_url: string | null
        }
        Insert: {
          conversation_id: string; sender_id: string; body: string; id?: string; created_at?: string
          kind?: MessageKind; reply_to_id?: string | null; attachment_path?: string | null; attachment_name?: string | null
          attachment_type?: string | null; attachment_size?: number | null; duration_ms?: number | null; link_url?: string | null
        }
        Update: Partial<Database['public']['Tables']['messages']['Row']>
        Relationships: []
      }
      conversation_reads: {
        Row: { conversation_id: string; user_id: string; last_read_at: string }
        Insert: never
        Update: never
        Relationships: []
      }
      message_reactions: {
        Row: { message_id: string; user_id: string; emoji: string; created_at: string }
        Insert: { message_id: string; emoji: string }
        Update: never
        Relationships: []
      }
      status_updates: {
        Row: { id: string; author_id: string; kind: 'text' | 'photo'; body: string; background: StatusBackground; photo_path: string | null; created_at: string; expires_at: string }
        Insert: { kind: 'text' | 'photo'; body?: string; background?: StatusBackground; photo_path?: string | null }
        Update: never
        Relationships: []
      }
      wiki_entries: {
        Row: WikiEntryFields & {
          id: string; status: WikiStatus; review_note: string; author_id: string | null; byline: string
          published_at: string | null; created_at: string; updated_at: string
        }
        Insert: WikiEntryFields & { status?: WikiStatus; byline?: string }
        Update: Partial<WikiEntryFields & { status: WikiStatus; review_note: string; byline: string }>
        Relationships: []
      }
      guide_notes: {
        Row: GuideNoteFields & { id: string; owner_id: string; created_at: string; updated_at: string }
        Insert: Partial<GuideNoteFields> & { title: string }
        Update: Partial<GuideNoteFields>
        Relationships: []
      }
      guide_note_shares: {
        Row: { note_id: string; shared_with: string; created_at: string }
        Insert: never
        Update: never
        Relationships: []
      }
      guide_note_files: {
        Row: { id: string; note_id: string; owner_id: string; path: string; name: string; mime_type: string; size_bytes: number; created_at: string }
        Insert: { note_id: string; path: string; name: string; mime_type: string; size_bytes: number }
        Update: never
        Relationships: []
      }
      reviews: {
        Row: {
          id: string
          booking_id: string
          reviewer_id: string
          reviewee_id: string
          rating: number
          comment: string | null
          created_at: string
        }
        Insert: Partial<Database['public']['Tables']['reviews']['Row']> & {
          booking_id: string
          reviewer_id: string
          reviewee_id: string
          rating: number
        }
        Update: Partial<Database['public']['Tables']['reviews']['Row']>
        Relationships: []
      }
      featured_packages: {
        Row: { package_id: string; featured_until: string | null; featured_by: string | null; created_at: string }
        Insert: { package_id: string; featured_until?: string | null }
        Update: { featured_until: string | null }
        Relationships: []
      }
      booking_stops: {
        Row: { id: string; booking_id: string; day: number; start_time: string | null; name: string; note: string; kind: StopKind; halal: boolean; status: StopStatus; position: number; created_by: string | null; created_at: string; updated_at: string }
        Insert: { booking_id: string; day: number; start_time: string | null; name: string; note: string; kind: StopKind; halal: boolean; status: StopStatus }
        Update: Partial<Omit<Database['public']['Tables']['booking_stops']['Insert'], 'booking_id'>>
        Relationships: []
      }
      host_payout_details: {
        Row: { host_id: string; account_name: string; duitnow_id: string; qr_path: string | null; updated_at: string }
        Insert: { account_name: string; duitnow_id: string; qr_path: string | null }
        Update: Partial<Database['public']['Tables']['host_payout_details']['Insert']>
        Relationships: []
      }
      booking_deposits: {
        Row: { id: string; booking_id: string; amount_rmy: number; due_date: string | null; note: string; status: DepositStatus; provider: string; provider_reference: string | null; payer_reference: string | null; host_note: string; submitted_at: string | null; paid_at: string | null; created_at: string; updated_at: string }
        Insert: Record<string, never>
        Update: Record<string, never>
        Relationships: []
      }
      group_profiles: {
        Row: { user_id: string; id: string; is_open: boolean; show_photo: boolean; display_name: string; intro: string; destinations: string; date_from: string | null; date_to: string | null; updated_at: string }
        Insert: Omit<Database['public']['Tables']['group_profiles']['Row'], 'user_id' | 'id' | 'updated_at'>
        Update: Partial<Database['public']['Tables']['group_profiles']['Insert']>
        Relationships: []
      }
      group_trips: {
        Row: { booking_id: string; spots: number; note: string; status: 'waiting' | 'open' | 'declined' | 'closed'; created_at: string; updated_at: string }
        Insert: Record<string, never>
        Update: Record<string, never>
        Relationships: []
      }
      trip_stories: {
        Row: { id: string; booking_id: string; author_id: string; author_name: string; title: string; body: string; photos: string[]; stops: string[]; location: string; trip_date: string; host_id: string; visibility: StoryVisibility; is_hidden: boolean; created_at: string; updated_at: string }
        Insert: Record<string, never>
        Update: Record<string, never>
        Relationships: []
      }
      business_categories: {
        Row: { id: string; slug: string; name: string; position: number; created_at: string }
        Insert: { slug: string; name: string; position?: number }
        Update: Partial<Database['public']['Tables']['business_categories']['Insert']>
        Relationships: []
      }
      businesses: {
        Row: BusinessFields & { id: string; created_at: string; updated_at: string }
        Insert: BusinessFields
        Update: Partial<BusinessFields>
        Relationships: []
      }
      featured_businesses: {
        Row: { business_id: string; starts_on: string; ends_on: string | null; position: number; note: string; featured_by: string | null; created_at: string }
        Insert: { business_id: string; starts_on?: string; ends_on?: string | null; position?: number; note?: string }
        Update: { starts_on?: string; ends_on?: string | null; position?: number; note?: string }
        Relationships: []
      }
      directory_ads: {
        Row: DirectoryAdFields & { id: string; created_by: string | null; created_at: string; updated_at: string }
        Insert: DirectoryAdFields
        Update: Partial<DirectoryAdFields>
        Relationships: []
      }
      content_posts: {
        Row: {
          id: string; kind: ContentKind; slug: string; title: string; excerpt: string; body: string; cover_path: string | null; cover_alt: string
          location: string; tags: string[]; author_id: string | null; byline: string; status: ContentStatus; published_at: string | null; is_featured: boolean
          review_note: string; business_id: string | null; business_name: string; business_address: string; business_url: string; rating: number | null
          created_at: string; updated_at: string
        }
        Insert: Record<string, never>
        Update: Record<string, never>
        Relationships: []
      }
      contact_messages: {
        Row: { id: string; name: string; email: string; topic: ContactTopic; message: string; user_id: string | null; status: 'new' | 'handled'; created_at: string }
        Insert: { name: string; email: string; topic: ContactTopic; message: string }
        Update: { status?: 'new' | 'handled' }
        Relationships: []
      }
      content_contributors: {
        Row: { user_id: string; can_publish: boolean; added_by: string | null; created_at: string }
        Insert: Record<string, never>
        Update: { can_publish?: boolean }
        Relationships: []
      }
      job_corrections: {
        Row: {
          id: string
          tour_guide_id: string
          booking_id: string | null
          request_id: string | null
          agency_id: string | null
          job_date: string
          job_title: string
          previous_status: 'confirmed' | 'completed' | 'accepted'
          new_status: 'cancelled'
          earnings_rmy: number
          was_paid: boolean
          reason: string
          created_by: string | null
          created_at: string
          flagged_at: string | null
          flagged_by: string | null
          flag_note: string | null
          undone_at: string | null
          undone_by: string | null
        }
        Insert: Record<string, never>
        Update: Record<string, never>
        Relationships: []
      }
      guide_job_payments: {
        Row: {
          id: string
          tour_guide_id: string
          booking_id: string | null
          request_id: string | null
          past_job_id: string | null
          agency_id: string | null
          job_date: string
          job_title: string
          amount_rmy: number
          status: 'paid' | 'unpaid'
          due_on: string
          paid_on: string | null
          note: string
          created_at: string
          updated_at: string
        }
        Insert: Record<string, never>
        Update: Record<string, never>
        Relationships: []
      }
    }
    Views: {
      tour_guide_public_details: {
        Row: {
          id: string
          full_name: string | null
          avatar_url: string | null
          average_rating: number
          total_reviews: number
          badge_languages: string[]
        }
        Relationships: []
      }
      tour_guide_public_profiles: {
        Row: { id: string; full_name: string | null; avatar_url: string | null }
        Relationships: []
      }
      guide_public_recommendations: {
        Row: { tour_guide_id: string; avatar_url: string | null; created_at: string }
        Relationships: []
      }
      tour_agency_public_profiles: {
        Row: {
          id: string
          agency_name: string
          company_bio: string
          avatar_url: string | null
          recommendation_count: number
        }
        Relationships: []
      }
      tour_guide_public_availability: {
        Row: { tour_guide_id: string; available_date: string }
        Relationships: []
      }
    }
    Functions: {
      complete_tour_guide_onboarding: {
        Args: {
          p_full_name: string
          p_phone: string
          p_ic_number: string
          p_age: number
          p_tg_license_number: string
          p_badge_languages: string[]
          p_employment_type: EmploymentType
          p_target_markets: string[]
          p_bio?: string | null
        }
        Returns: undefined
      }
      complete_explorer_onboarding: {
        Args: {
          p_full_name: string
          p_phone: string
          p_age: number
          p_country: string
          p_travel_style: TravelStyle
          p_planned_visit_date: string
          p_search_destinations?: string[]
          p_group_age_range?: string | null
          p_group_type?: 'individual' | 'group'
          p_dietary_requirements?: string | null
          p_special_requirements?: string | null
          p_budget_per_person_rmy?: number | null
          p_num_pax?: number
        }
        Returns: undefined
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      current_user_role: { Args: Record<PropertyKey, never>; Returns: UserRole }
      set_tour_guide_verification_status: {
        Args: { p_guide_id: string; p_status: 'verified' | 'rejected' }
        Returns: undefined
      }
      is_account_active: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_public_tour_package_owner: {
        Args: { p_tg_id: string | null; p_agency_id: string | null }
        Returns: boolean
      }
      respond_to_agency_guide_request: {
        Args: { p_request_id: string; p_response: 'accepted' | 'declined' }
        Returns: undefined
      }
      assign_guide_request: { Args: { p_request_id: string; p_booking_id: string | null }; Returns: undefined }
      correct_past_job: { Args: { p_booking_id: string | null; p_request_id: string | null; p_reason: string }; Returns: string }
      flag_job_correction: { Args: { p_correction_id: string; p_note: string }; Returns: undefined }
      undo_job_correction: { Args: { p_correction_id: string }; Returns: undefined }
      set_job_payment: { Args: { p_kind: 'booking' | 'agency' | 'logged'; p_job_id: string; p_status: 'paid' | 'unpaid'; p_due_on: string | null; p_paid_on: string | null; p_note: string }; Returns: string }
      clear_job_payment: { Args: { p_kind: 'booking' | 'agency' | 'logged'; p_job_id: string }; Returns: undefined }
      booking_trip: { Args: { p_booking_id: string }; Returns: BookingTrip | null }
      request_deposit: { Args: { p_booking_id: string; p_amount: number; p_due_date: string | null; p_note: string }; Returns: undefined }
      submit_deposit: { Args: { p_deposit_id: string; p_reference: string }; Returns: undefined }
      answer_deposit: { Args: { p_deposit_id: string; p_status: 'paid' | 'requested' | 'cancelled'; p_note?: string }; Returns: undefined }
      set_group_trip: { Args: { p_booking_id: string; p_open: boolean; p_spots: number | null; p_note: string }; Returns: undefined }
      answer_group_trip: { Args: { p_booking_id: string; p_agree: boolean }; Returns: undefined }
      list_group_trips: { Args: Record<PropertyKey, never>; Returns: GroupTripRow[] }
      list_group_travellers: { Args: Record<PropertyKey, never>; Returns: GroupTraveller[] }
      my_group_requests: { Args: Record<PropertyKey, never>; Returns: GroupRequestRow[] }
      request_to_join: { Args: { p_booking_id: string; p_pax: number; p_message: string }; Returns: undefined }
      invite_to_group: { Args: { p_profile_id: string; p_booking_id: string; p_message: string }; Returns: undefined }
      answer_group_request: { Args: { p_request_id: string; p_accept: boolean }; Returns: string | null }
      end_group_request: { Args: { p_request_id: string }; Returns: undefined }
      my_badge_code: { Args: { p_renew?: boolean }; Returns: string | null }
      verify_guide_badge: { Args: { p_code: string }; Returns: BadgeCheck | null }
      start_trip_story: { Args: { p_booking_id: string }; Returns: string }
      save_trip_story: { Args: { p_story_id: string; p_author_name: string; p_title: string; p_body: string; p_photos: string[]; p_show_stops: boolean; p_visibility: StoryVisibility }; Returns: undefined }
      set_story_hidden: { Args: { p_story_id: string; p_hidden: boolean }; Returns: undefined }
      read_trip_stories: { Args: { p_story_id?: string; p_host_id?: string; p_limit?: number; p_offset?: number }; Returns: StoryRow[] }
      content_role: { Args: Record<PropertyKey, never>; Returns: ContentRole | null }
      create_content_post: { Args: { p_kind: ContentKind }; Returns: string }
      save_content_post: {
        Args: {
          p_post_id: string; p_kind: ContentKind; p_slug: string; p_title: string; p_excerpt: string; p_body: string; p_cover_path: string | null; p_cover_alt: string
          p_location: string; p_tags: string[]; p_byline: string; p_business_id: string | null; p_business_name: string; p_business_address: string
          p_business_url: string; p_rating: number | null
        }
        Returns: undefined
      }
      set_content_post_status: { Args: { p_post_id: string; p_status: ContentStatus; p_publish_at?: string | null; p_note?: string }; Returns: undefined }
      set_content_post_featured: { Args: { p_post_id: string; p_featured: boolean }; Returns: undefined }
      add_content_contributor: { Args: { p_email: string; p_can_publish: boolean }; Returns: string }
      claim_trip_plan: { Args: Record<PropertyKey, never>; Returns: boolean }
      close_trip_request: { Args: { p_request_id: string }; Returns: undefined }
      submit_trip_offer: { Args: { p_request_id: string; p_price: number; p_message: string }; Returns: undefined }
      withdraw_trip_offer: { Args: { p_offer_id: string }; Returns: undefined }
      accept_trip_offer: { Args: { p_offer_id: string }; Returns: string }
      update_booking_status: {
        Args: { p_booking_id: string; p_status: 'confirmed' | 'cancelled' | 'completed' }
        Returns: undefined
      }
      create_guest_booking: {
        Args: { p_package_id: string; p_booking_date: string; p_num_pax: number }
        Returns: string
      }
      add_booking_group_guest: {
        Args: { p_conversation_id: string; p_guest_email: string }
        Returns: undefined
      }
      is_conversation_participant: {
        Args: { p_conversation_id: string; p_user_id: string }
        Returns: boolean
      }
      conversation_members: {
        Args: { p_conversation_id: string }
        Returns: { user_id: string; participant_role: 'explorer' | 'tour_guide' | 'agency'; display_name: string; avatar_url: string | null; last_read_at: string | null }[]
      }
      mark_conversation_read: { Args: { p_conversation_id: string }; Returns: undefined }
      my_unread_counts: { Args: Record<PropertyKey, never>; Returns: { conversation_id: string; unread: number }[] }
      set_conversation_closed: { Args: { p_conversation_id: string; p_closed: boolean }; Returns: undefined }
      status_feed: { Args: Record<PropertyKey, never>; Returns: StatusFeedRow[] }
      mark_status_viewed: { Args: { p_status_id: string }; Returns: undefined }
      status_viewers: { Args: { p_status_id: string }; Returns: { viewer_id: string; display_name: string; viewed_at: string }[] }
      wiki_role: { Args: Record<PropertyKey, never>; Returns: 'admin' | 'guide' | null }
      share_guide_note: { Args: { p_note_id: string; p_email: string }; Returns: string }
      guide_note_share_list: { Args: { p_note_id: string }; Returns: { user_id: string; display_name: string; created_at: string }[] }
      notes_shared_with_me: { Args: Record<PropertyKey, never>; Returns: SharedNoteRow[] }
    }
  }
}
