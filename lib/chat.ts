/** Private bucket for files sent in chats. Path: <chat id>/<sender id>/<file>. */
export const CHAT_BUCKET = 'chat-attachments'
/** Private bucket for status photos. Path: <author id>/<file>. */
export const STATUS_BUCKET = 'status-media'

export const MAX_CHAT_FILE_BYTES = 20 * 1024 * 1024
export const MAX_VOICE_MS = 5 * 60 * 1000

export type MessageKind = 'text' | 'voice' | 'file' | 'image' | 'cloud'

/** The reactions people can add. The database accepts these and no others. */
export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏', '🎉', '🔥'] as const
export type Reaction = (typeof REACTIONS)[number]
export const isReaction = (value: string): value is Reaction => (REACTIONS as readonly string[]).includes(value)

/** File types the chat bucket takes, with the extension each is saved under. */
export const CHAT_FILE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'audio/webm': 'webm',
  'audio/ogg': 'ogg',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/mpeg': 'mp3',
  'audio/aac': 'aac',
  'audio/wav': 'wav',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
  'application/pdf': 'pdf',
  'text/plain': 'txt',
  'text/csv': 'csv',
  'application/msword': 'doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
  'application/vnd.ms-excel': 'xls',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx',
  'application/vnd.ms-powerpoint': 'ppt',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx',
  'application/zip': 'zip',
}
export const CHAT_FILE_ACCEPT = Object.keys(CHAT_FILE_TYPES).join(',')

/** The content type without parameters ("audio/webm;codecs=opus" → "audio/webm"). */
export const baseType = (type: string) => type.split(';')[0].trim().toLowerCase()

/** The kind of message a file becomes. */
export function kindForFile(type: string): 'image' | 'voice' | 'file' {
  const base = baseType(type)
  if (base.startsWith('image/') && base !== 'image/heic' && base !== 'image/heif') return 'image'
  return 'file'
}

/** The path a file is stored under, checked again by the database. */
export const CHAT_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[a-z0-9-]+\.[a-z0-9]{1,8}$/

/** Names the cloud service a shared link points to, for the label on the message. */
export function cloudProvider(url: string): string {
  let host = ''
  try {
    host = new URL(url).hostname.toLowerCase()
  } catch {
    return 'Shared link'
  }
  if (host.endsWith('drive.google.com') || host.endsWith('docs.google.com') || host.endsWith('photos.google.com') || host === 'photos.app.goo.gl') return 'Google Drive'
  if (host.endsWith('dropbox.com') || host === 'db.tt') return 'Dropbox'
  if (host.endsWith('onedrive.live.com') || host === '1drv.ms' || host.endsWith('sharepoint.com')) return 'OneDrive'
  if (host.endsWith('icloud.com')) return 'iCloud'
  if (host.endsWith('box.com')) return 'Box'
  if (host.endsWith('wetransfer.com') || host === 'we.tl') return 'WeTransfer'
  return host.replace(/^www\./, '') || 'Shared link'
}

export function formatBytes(bytes: number | null | undefined) {
  if (!bytes) return ''
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatDuration(ms: number | null | undefined) {
  const total = Math.max(0, Math.round((ms ?? 0) / 1000))
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`
}

/** A short line for a message, used in reply quotes and the inbox. */
export function messagePreview(message: { kind: string; body: string; attachmentName?: string | null }) {
  const body = message.body.trim()
  switch (message.kind) {
    case 'voice': return 'Voice note'
    case 'image': return body ? `Photo · ${body}` : 'Photo'
    case 'file': return `File · ${message.attachmentName ?? 'attachment'}`
    case 'cloud': return `Link · ${message.attachmentName ?? 'shared file'}`
    default: return body
  }
}

export const STATUS_BACKGROUNDS = ['leaf', 'clay', 'coral', 'forest', 'ink'] as const
export type StatusBackground = (typeof STATUS_BACKGROUNDS)[number]
/** Background classes for text status updates, from the theme's colours. */
export const STATUS_BACKGROUND_CLASS: Record<StatusBackground, string> = {
  leaf: 'bg-leaf-fill text-white',
  clay: 'bg-clay text-white',
  coral: 'bg-coral-fill text-white',
  forest: 'bg-forest text-cream',
  ink: 'bg-ink text-canvas',
}
