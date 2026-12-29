import 'server-only'
import { headers } from 'next/headers'

/**
 * The address the visitor is using right now, for links sent by
 * email. Supabase only follows addresses on its own allow list, so
 * a forged Host header cannot send anyone elsewhere.
 */
export async function getSiteOrigin() {
  const requestHeaders = await headers()
  const host = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host') ?? 'localhost:3000'
  const protocol = requestHeaders.get('x-forwarded-proto')?.split(',')[0] ?? (host.startsWith('localhost') ? 'http' : 'https')
  return `${protocol}://${host}`
}
