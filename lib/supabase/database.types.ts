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
      }
    }
  }
}
