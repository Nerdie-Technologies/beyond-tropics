import { NextResponse, type NextRequest } from 'next/server'
import { MEDIA_PATH, WIKI_BUCKET } from '@/lib/content/media'
import { createClient } from '@/lib/supabase/server'

// Long enough for a slow page to finish loading; the browser keeps the photo once loaded.
const SIGNED_FOR_SECONDS = 600

/**
 * Sends a verified tour guide or administrator on to a short-lived signed
 * address for a wiki photo. Storage policies decide who may read it, so
 * anyone else, signed in or not, gets "not found".
 */
export async function GET(_request: NextRequest, { params }: { params: Promise<{ entry: string; file: string }> }) {
  const { entry, file } = await params
  const path = `${entry}/${file}`
  if (!MEDIA_PATH.test(path)) return new NextResponse('Not found', { status: 404 })

  const supabase = await createClient()
  const { data } = await supabase.storage.from(WIKI_BUCKET).createSignedUrl(path, SIGNED_FOR_SECONDS)
  if (!data?.signedUrl) return new NextResponse('Not found', { status: 404, headers: { 'Cache-Control': 'private, no-store' } })

  const response = NextResponse.redirect(data.signedUrl, 302)
  response.headers.set('Cache-Control', `private, max-age=${SIGNED_FOR_SECONDS - 60}`)
  response.headers.set('Referrer-Policy', 'no-referrer')
  return response
}
