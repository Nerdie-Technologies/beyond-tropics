import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const rawQuery = request.nextUrl.searchParams.get('q') ?? ''
  const query = rawQuery.replace(/[,%()]/g, ' ').replace(/\s+/g, ' ').trim()
  if (query.length < 3) return NextResponse.json({ results: [] })

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('tour_packages')
    .select('id, title, location, cover_image_url, base_price_rmy')
    .eq('is_active', true)
    .or(`title.ilike.%${query}%,location.ilike.%${query}%`)
    .limit(6)

  if (error) return NextResponse.json({ results: [] }, { status: 200 })
  return NextResponse.json({ results: data ?? [] }, { headers: { 'Cache-Control': 'no-store' } })
}
