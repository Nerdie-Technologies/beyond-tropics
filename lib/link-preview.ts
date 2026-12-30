import 'server-only'
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'

export type LinkPreview = { title: string; description: string; image: string | null; site: string }

const MAX_BYTES = 512 * 1024
const TIMEOUT_MS = 5000
const MAX_REDIRECTS = 3

/** Addresses on the open internet only: no private, local or reserved ranges. */
function isPublicAddress(address: string) {
  if (isIP(address) === 4) {
    const [a, b] = address.split('.').map(Number)
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false
    if (a === 100 && b >= 64 && b <= 127) return false
    if (a === 169 && b === 254) return false
    if (a === 172 && b >= 16 && b <= 31) return false
    if (a === 192 && (b === 168 || b === 0)) return false
    if (a === 198 && (b === 18 || b === 19)) return false
    return true
  }
  const lower = address.toLowerCase()
  if (lower === '::' || lower === '::1') return false
  if (lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return false
  if (lower.startsWith('::ffff:')) return isPublicAddress(lower.slice(7))
  return true
}

async function assertPublicUrl(url: URL) {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Only web links can be previewed.')
  if (url.username || url.password) throw new Error('Links with a sign-in can’t be previewed.')
  if (url.port && url.port !== '80' && url.port !== '443') throw new Error('This link can’t be previewed.')
  const host = url.hostname.replace(/^\[|\]$/g, '')
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) throw new Error('This link can’t be previewed.')
  const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true })
  if (!addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) throw new Error('This link can’t be previewed.')
}

function decode(text: string) {
  return text
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Math.min(Number(code), 0x10ffff)))
    .replace(/\s+/g, ' ')
    .trim()
}

function metaContent(html: string, names: string[]) {
  for (const name of names) {
    const tag = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*>`, 'i').exec(html)?.[0]
    const content = tag && /content=["']([^"']*)["']/i.exec(tag)?.[1]
    if (content) return decode(content)
  }
  return ''
}

/**
 * Reads a page's title, description and picture for a saved link. Runs on the
 * server, follows at most three redirects, refuses private addresses and
 * reads at most 512 KB.
 */
export async function fetchLinkPreview(raw: string): Promise<LinkPreview> {
  let url = new URL(raw)
  let response: Response | null = null
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    await assertPublicUrl(url)
    response = await fetch(url, {
      redirect: 'manual',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { 'user-agent': 'BeyondTropicsLinkPreview/1.0', accept: 'text/html,application/xhtml+xml' },
    })
    const location = response.headers.get('location')
    if (response.status >= 300 && response.status < 400 && location) {
      url = new URL(location, url)
      continue
    }
    break
  }
  if (!response || !response.ok) throw new Error('The page could not be read.')
  if (!/text\/html|application\/xhtml/i.test(response.headers.get('content-type') ?? '')) {
    return { title: '', description: '', image: null, site: url.hostname.replace(/^www\./, '') }
  }

  const reader = response.body?.getReader()
  let html = ''
  if (reader) {
    const decoder = new TextDecoder()
    let size = 0
    while (size < MAX_BYTES) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      html += decoder.decode(value, { stream: true })
      if (/<\/head>/i.test(html)) break
    }
    await reader.cancel().catch(() => {})
  }

  const title = metaContent(html, ['og:title', 'twitter:title']) || decode(/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ?? '')
  const description = metaContent(html, ['og:description', 'twitter:description', 'description'])
  const imageRaw = metaContent(html, ['og:image', 'og:image:url', 'twitter:image'])
  let image: string | null = null
  try {
    const resolved = imageRaw ? new URL(imageRaw, url) : null
    image = resolved && resolved.protocol === 'https:' && resolved.href.length <= 2000 ? resolved.href : null
  } catch {
    image = null
  }
  const site = metaContent(html, ['og:site_name']) || url.hostname.replace(/^www\./, '')
  return { title: title.slice(0, 300), description: description.slice(0, 600), image, site: site.slice(0, 120) }
}
