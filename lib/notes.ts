import { CHAT_FILE_TYPES } from '@/lib/chat'

/** Private bucket for files kept with guide notes. Path: <owner id>/<note id>/<file>. */
export const NOTES_BUCKET = 'guide-notes'
export const MAX_NOTE_FILE_BYTES = 20 * 1024 * 1024

/** The same file types as chats, plus Markdown. */
export const NOTE_FILE_TYPES: Record<string, string> = { ...CHAT_FILE_TYPES, 'text/markdown': 'md' }
export const NOTE_FILE_ACCEPT = [...Object.keys(NOTE_FILE_TYPES), '.md'].join(',')

export const NOTE_FILE_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\/[a-z0-9-]+\.[a-z0-9]{1,8}$/

export type NoteSummary = {
  id: string
  kind: 'note' | 'link'
  title: string
  body: string
  url: string | null
  preview_title: string
  preview_description: string
  preview_image: string | null
  preview_site: string
  tags: string[]
  pinned: boolean
  updated_at: string
}
