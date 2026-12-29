import 'server-only'
import type { SavedTrip } from '@/lib/saved-trips'
import { readDays } from '@/lib/saved-trips-schema'
import { datesBetween } from '@/lib/trip-dates'
import type { Database } from './database.types'
import { getSupabase } from './session'

const COLUMNS = 'id, title, destination, summary, start_date, end_date, num_pax, budget_rmy, days, updated_at'
type Row = Omit<Database['public']['Tables']['saved_trips']['Row'], 'user_id' | 'created_at'>

function toTrip(row: Row): SavedTrip & { updatedAt: string } {
  const days = readDays(row.days)
  return {
    id: row.id,
    title: row.title,
    destination: row.destination,
    summary: row.summary,
    startDate: row.start_date,
    endDate: row.end_date,
    guests: row.num_pax,
    budget: row.budget_rmy === null ? null : Number(row.budget_rmy),
    days: datesBetween(row.start_date, row.end_date).map((_, index) => days[index] ?? { heading: '', activities: [] }),
    updatedAt: row.updated_at,
  }
}

/** The signed-in person's trips; row-level security hides everyone else's. */
export async function getSavedTrips() {
  const supabase = await getSupabase()
  const { data } = await supabase.from('saved_trips').select(COLUMNS).order('updated_at', { ascending: false }).limit(100)
  return (data ?? []).map(toTrip)
}

export async function getSavedTrip(id: string) {
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) return null
  const supabase = await getSupabase()
  const { data } = await supabase.from('saved_trips').select(COLUMNS).eq('id', id).maybeSingle()
  return data ? toTrip(data) : null
}
