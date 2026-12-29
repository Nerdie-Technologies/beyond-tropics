import { NextResponse, type NextRequest } from 'next/server'
import { searchPackages } from '@/lib/supabase/queries'

export async function GET(request: NextRequest) {
  const query = (request.nextUrl.searchParams.get('q') ?? '').trim()
  if (query.length < 3) return NextResponse.json({ results: [] })
  return NextResponse.json({ results: await searchPackages(query) }, { headers: { 'Cache-Control': 'private, max-age=60' } })
}
