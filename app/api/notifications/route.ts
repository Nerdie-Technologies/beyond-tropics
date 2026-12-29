import { NextResponse } from 'next/server'
import { getNotificationFeed } from '@/lib/supabase/notification-feed'
import { getSupabase, getViewer } from '@/lib/supabase/session'

export async function GET() {
  const viewer = await getViewer()
  if (!viewer) return NextResponse.json({ error: 'Sign in first.' }, { status: 401 })

  const supabase = await getSupabase()
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', viewer.id).maybeSingle()
  const items = await getNotificationFeed(supabase, { id: viewer.id, role: profile?.role ?? null }, viewer.notificationPrefs)
  return NextResponse.json({ viewerId: viewer.id, items }, { headers: { 'Cache-Control': 'no-store' } })
}
