'use client'

import { useActionState, useRef, useState } from 'react'
import { Camera, Cloud, LoaderCircle, Mic, Paperclip, Send, Square, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { baseType, CHAT_BUCKET, CHAT_FILE_ACCEPT, CHAT_FILE_TYPES, formatDuration, kindForFile, MAX_CHAT_FILE_BYTES } from '@/lib/chat'
import { preparePhoto } from '@/lib/uploads'
import { sendAttachmentMessage, sendCloudLink, sendConversationMessage, type MessageActionState } from '../actions'
import { useVoiceRecorder } from './use-voice-recorder'

const initialState: MessageActionState = {}
const iconButton = 'press grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line text-body hover:bg-inset disabled:opacity-50'

export type ReplyTarget = { id: string; name: string; preview: string }

export function Composer({
  conversationId,
  currentUserId,
  replyTo,
  onClearReply,
  upgraded,
}: {
  conversationId: string
  currentUserId: string
  replyTo: ReplyTarget | null
  onClearReply: () => void
  /** False until the database has the columns for files and replies. */
  upgraded: boolean
}) {
  const [showLink, setShowLink] = useState(false)
  // A sent message or link clears the quote it answered.
  const [sendState, sendAction, sending] = useActionState(async (previous: MessageActionState, formData: FormData) => {
    const result = await sendConversationMessage(previous, formData)
    if (result.success) onClearReply()
    return result
  }, initialState)
  const [linkState, linkAction, sharing] = useActionState(async (previous: MessageActionState, formData: FormData) => {
    const result = await sendCloudLink(previous, formData)
    if (result.success) {
      onClearReply()
      setShowLink(false)
    }
    return result
  }, initialState)
  const [uploading, setUploading] = useState('')
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const voice = useVoiceRecorder()

  async function upload(blob: Blob, name: string, type: string, kind: 'voice' | 'file' | 'image', durationMs?: number) {
    setError('')
    const base = baseType(type)
    const extension = CHAT_FILE_TYPES[base]
    if (!extension) return setError('This kind of file can’t be sent. Try a photo, PDF, document, audio or video file.')
    if (blob.size > MAX_CHAT_FILE_BYTES) return setError('Files must be 20 MB or smaller. For bigger files, share a cloud link.')
    setUploading(kind === 'voice' ? 'Sending voice note…' : `Sending ${name}…`)
    const supabase = createClient()
    const path = `${conversationId}/${currentUserId}/${crypto.randomUUID()}.${extension}`
    const { error: uploadError } = await supabase.storage.from(CHAT_BUCKET).upload(path, blob, { contentType: base, upsert: false })
    if (uploadError) {
      setUploading('')
      return setError(/row-level security|policy/i.test(uploadError.message) ? 'This chat is paused, so files can’t be sent right now.' : uploadError.message)
    }
    const result = await sendAttachmentMessage({
      conversationId, kind, path, name: name.slice(0, 200), type: base, size: blob.size, durationMs,
      replyTo: replyTo?.id,
    }).catch(() => ({ error: 'The file could not be sent. Try again.' }))
    setUploading('')
    if (result.error) return setError(result.error)
    onClearReply()
  }

  async function chooseFile(file: File | undefined, input: HTMLInputElement | null) {
    if (input) input.value = ''
    if (!file) return
    const kind = kindForFile(file.type)
    // Photos are redrawn smaller, which also drops where they were taken.
    if (kind === 'image' && ['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      try {
        const photo = await preparePhoto(file)
        return upload(photo, file.name.replace(/\.[^.]+$/, '') + '.jpg', 'image/jpeg', 'image')
      } catch {
        return setError('This photo could not be read. Try another one.')
      }
    }
    return upload(file, file.name, file.type || 'application/octet-stream', kind)
  }

  async function finishVoice() {
    const clip = await voice.stop()
    if (clip) await upload(clip.blob, 'Voice note', clip.type, 'voice', clip.durationMs)
  }

  const busy = Boolean(uploading) || sending || sharing

  return (
    <div className="border-t border-line-soft p-4">
      {replyTo && <div className="mb-2 flex items-start justify-between gap-2 rounded-xl border-l-4 border-clay/60 bg-inset/70 px-3 py-2 text-xs text-soft">
        <span className="min-w-0"><span className="block font-semibold text-body">Replying to {replyTo.name}</span><span className="line-clamp-2 break-words">{replyTo.preview}</span></span>
        <button type="button" onClick={onClearReply} aria-label="Stop replying" className="press grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-surface"><X className="h-4 w-4" /></button>
      </div>}

      {showLink && <form action={linkAction} className="mb-2 space-y-2 rounded-2xl border border-line bg-canvas p-4">
        <input type="hidden" name="conversationId" value={conversationId} />
        {replyTo && <input type="hidden" name="replyTo" value={replyTo.id} />}
        <label className="block space-y-1 text-xs font-medium text-soft">Link to a file in Google Drive, Dropbox, OneDrive or iCloud
          <input name="url" type="url" required placeholder="https://drive.google.com/…" className={inputClass} />
        </label>
        <label className="block space-y-1 text-xs font-medium text-soft">Note (optional)
          <input name="note" maxLength={4000} placeholder="Our tour photos from day one" className={inputClass} />
        </label>
        <p className="text-xs text-quiet">Check the file’s sharing settings so the group can open it.</p>
        <div className="flex items-center gap-2">
          <button type="submit" disabled={sharing} className="h-10 rounded-full bg-leaf-fill px-4 text-sm font-medium text-white hover:bg-leaf-hover disabled:opacity-50 press">{sharing ? 'Sharing…' : 'Share link'}</button>
          <button type="button" onClick={() => setShowLink(false)} className="h-10 rounded-full px-4 text-sm text-quiet hover:text-ink">Cancel</button>
          {linkState.error && <p role="alert" className="text-sm text-danger">{linkState.error}</p>}
        </div>
      </form>}

      {voice.recording ? <div className="flex items-center justify-between gap-4 rounded-2xl border border-danger/40 bg-bad px-4 py-2">
        <p className="flex items-center gap-2 text-sm text-ink" aria-live="polite"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger" aria-hidden /> Recording {formatDuration(voice.elapsed)}</p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={voice.cancel} className="h-10 rounded-full px-4 text-sm text-quiet hover:text-ink">Cancel</button>
          <button type="button" onClick={() => void finishVoice()} className="press inline-flex h-10 items-center gap-2 rounded-full bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover"><Square className="h-4 w-4" /> Stop and send</button>
        </div>
      </div> : <form action={sendAction}>
        <input type="hidden" name="conversationId" value={conversationId} />
        {replyTo && <input type="hidden" name="replyTo" value={replyTo.id} />}
        <label htmlFor="message-body" className="sr-only">Write a message</label>
        <textarea id="message-body" name="body" required maxLength={4000} rows={3} placeholder="Message the guide and booking group…" className={inputClass}
          onKeyDown={(event) => { if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) event.currentTarget.form?.requestSubmit() }} />
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          {upgraded ? <div className="flex items-center gap-2">
            <input ref={fileRef} type="file" accept={CHAT_FILE_ACCEPT} className="sr-only" tabIndex={-1} aria-hidden onChange={(event) => void chooseFile(event.target.files?.[0], fileRef.current)} />
            <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="sr-only" tabIndex={-1} aria-hidden onChange={(event) => void chooseFile(event.target.files?.[0], cameraRef.current)} />
            <button type="button" disabled={busy} onClick={() => fileRef.current?.click()} className={iconButton} aria-label="Send a photo or file from this device" title="Photo or file"><Paperclip className="h-4 w-4" /></button>
            <button type="button" disabled={busy} onClick={() => cameraRef.current?.click()} className={iconButton} aria-label="Take a photo" title="Camera"><Camera className="h-4 w-4" /></button>
            <button type="button" disabled={busy} onClick={() => setShowLink((current) => !current)} aria-expanded={showLink} className={iconButton} aria-label="Share a cloud link" title="Cloud link"><Cloud className="h-4 w-4" /></button>
            {voice.supported && <button type="button" disabled={busy} onClick={() => void voice.start()} className={iconButton} aria-label="Record a voice note" title="Voice note"><Mic className="h-4 w-4" /></button>}
          </div> : <span className="text-xs text-faint">Messages are visible to booking group members.</span>}
          <div className="flex items-center gap-2">
            {uploading && <span className="flex items-center gap-1 text-xs text-quiet" aria-live="polite"><LoaderCircle className="h-4 w-4 animate-spin" /> {uploading}</span>}
            <button type="submit" disabled={busy} className="press inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-brand px-6 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50"><Send className="h-4 w-4" /> {sending ? 'Sending…' : 'Send'}</button>
          </div>
        </div>
      </form>}
      {(error || sendState.error || voice.error) && <p role="alert" className="mt-2 text-sm text-danger">{error || sendState.error || voice.error}</p>}
    </div>
  )
}

export const inputClass = 'w-full border border-line bg-surface px-4 py-2 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15 rounded-xl'
