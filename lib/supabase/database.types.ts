// Hand-written minimal types covering the tables used by the auth and
// onboarding flow. Replace this file with the generated version once your
// project is linked:
//
//   npx supabase gen types typescript --project-id <your-project-ref> > lib/supabase/database.types.ts

export type UserRole = 'explorer' | 'tour_guide' | 'admin'
export type EmploymentType = 'part_time' | 'full_time'
export type VerificationStatus = 'pending' | 'verified' | 'rejected'
export type TravelStyle = 'solo' | 'group' | 'family' | 'couple'

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          role: UserRole | null
          full_name: string | null
          avatar_url: string | null
          phone: string | null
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
          tg_id: string
          title: string
          description: string | null
          location: string
          base_price_rmy: number
          duration_hours: number
          max_group_size: number
          itinerary_summary: ({ label?: string; name?: string } | string)[]
          cover_image_url: string | null
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: Partial<Database['public']['Tables']['tour_packages']['Row']> & {
          tg_id: string
          title: string
          location: string
          base_price_rmy: number
          duration_hours: number
          max_group_size: number
        }
        Update: Partial<Database['public']['Tables']['tour_packages']['Row']>
        Relationships: [
          {
            foreignKeyName: 'tour_packages_tg_id_fkey'
            columns: ['tg_id']
            isOneToOne: false
            referencedRelation: 'tour_guides'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      tour_guide_public_profiles: {
        Row: { id: string; full_name: string | null; avatar_url: string | null }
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
        }
        Returns: undefined
      }
    }
  }
}
