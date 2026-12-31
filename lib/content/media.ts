export const CONTENT_BUCKET = 'content-media'

/**
 * The public address of a picture stored for a post. Pictures are saved in
 * posts by their path ("<post id>/<file>.jpg"), so a move to another Supabase
 * project only changes this one line.
 */
export function contentMediaUrl(path: string) {
  if (/^https:\/\//.test(path)) return path
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, '') ?? ''
  return `${base}/storage/v1/object/public/${CONTENT_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`
}

/** Private bucket for travel wiki photos, read by verified tour guides and administrators. */
export const WIKI_BUCKET = 'wiki-media'

/**
 * The address of a wiki photo. The photo route checks who is asking and sends
 * them on to a short-lived signed address, so the photo can't be opened by
 * anyone else, and pages never hold an address that expires.
 */
export function wikiMediaUrl(path: string) {
  if (/^https:\/\//.test(path)) return path
  return `/wiki/photo/${path.split('/').map(encodeURIComponent).join('/')}`
}

/** Only pictures stored for this post, or ones on another https site, are shown. */
export const MEDIA_PATH = /^[0-9a-f-]{36}\/[a-z0-9-]+\.(jpg|png|webp)$/
