'use client'

import { useState, useTransition } from 'react'
import { Check, CheckCheck, Cloud, Download, FileText, Mic, Reply, SmilePlus } from 'lucide-react'
import { formatBytes, formatDuration, REACTIONS } from '@/lib/chat'
import { toggleReaction } from '../actions'
import type { ChatMember, ChatMessage } from './conversation-chat'

const timeFormat = new Intl.DateTimeFormat('en-MY', { dateStyle: 'short', timeStyle: 'short' })

export function MessageBubble({
  conversationId,
  message,
  own,
  sender,
  members,
  currentUserId,
  translation,
  translationLanguage,
  canInteract,
  showReceipts,
  onReply,
  onJump,
}: {
  conversationId: string
  message: ChatMessage
  own: boolean
  sender: ChatMember | undefined
  members: ChatMember[]
  currentUserId: string
  translation: string | null
  translationLanguage: string
  canInteract: boolean
  showReceipts: boolean
  onReply: () => void
  onJump: (id: string) => void
}) {
  const [picking, setPicking] = useState(false)
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const nameOf = (userId: string | null) => (userId === currentUserId ? 'You' : members.find((member) => member.userId === userId)?.name ?? 'Someone')

  // Who has opened the chat since this message was sent.
  const others = members.filter((member) => member.userId !== message.senderId)
  const seenBy = others.filter((member) => member.lastReadAt && member.lastReadAt >= message.createdAt)
  const seenByAll = others.length > 0 && seenBy.length === others.length

  const grouped = new Map<string, string[]>()
  for (const reaction of message.reactions) grouped.set(reaction.emoji, [...(grouped.get(reaction.emoji) ?? []), reaction.userId])

  function react(emoji: string) {
    setPicking(false)
    setError('')
    const mine = message.reactions.some((reaction) => reaction.emoji === emoji && reaction.userId === currentUserId)
    startTransition(async () => {
      const result = await toggleReaction(conversationId, message.id, emoji, !mine).catch(() => ({ error: 'That reaction could not be saved.' }))
      if (result.error) setError(result.error)
    })
  }

  return (
    <article id={`message-${message.id}`} className={`group flex max-w-[85%] flex-col lg:max-w-2xl ${own ? 'self-end items-end' : 'self-start items-start'}`}>
      <div className={`w-full rounded-3xl border px-4 py-2 ${own ? 'rounded-br-md border-leaf bg-good' : 'rounded-bl-md border-line bg-surface'}`}>
        <div className="flex items-center justify-between gap-6">
          <p className="text-xs font-semibold text-body">{own ? 'You' : sender?.name ?? 'Member'}</p>
          <time dateTime={message.createdAt} className="text-xs text-faint">{timeFormat.format(new Date(message.createdAt))}</time>
        </div>

        {message.replyTo && <button type="button" onClick={() => onJump(message.replyTo!.id)} className="mt-2 block w-full rounded-xl border-l-4 border-clay/60 bg-inset/70 px-3 py-1.5 text-left text-xs text-soft hover:bg-inset">
          <span className="block font-semibold text-body">{message.replyTo.senderId ? nameOf(message.replyTo.senderId) : 'Reply'}</span>
          <span className="line-clamp-2 break-words">{message.replyTo.preview}</span>
        </button>}

        <Attachment message={message} />

        {message.body && <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-5 text-body">{message.body}</p>}
        {translation && <p lang={translationLanguage} dir="auto" className="mt-2 whitespace-pre-wrap break-words border-t border-line pt-2 text-sm leading-5 text-soft"><span className="sr-only">Translation: </span>{translation}</p>}

        {own && showReceipts && <p className="mt-1 flex items-center justify-end gap-1 text-[11px] text-faint" title={seenBy.length ? `Seen by ${seenBy.map((member) => member.name).join(', ')}` : 'Sent'}>
          {seenByAll ? <CheckCheck className="h-3.5 w-3.5 text-leaf" aria-hidden /> : seenBy.length ? <CheckCheck className="h-3.5 w-3.5" aria-hidden /> : <Check className="h-3.5 w-3.5" aria-hidden />}
          <span>{seenByAll ? (others.length === 1 ? 'Seen' : 'Seen by everyone') : seenBy.length ? `Seen by ${seenBy.map((member) => member.name).join(', ')}` : 'Sent'}</span>
        </p>}
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-1">
        {[...grouped].map(([emoji, userIds]) => {
          const mine = userIds.includes(currentUserId)
          return <button key={emoji} type="button" disabled={!canInteract || pending} onClick={() => react(emoji)} title={userIds.map(nameOf).join(', ')} aria-pressed={mine} className={`press inline-flex h-7 items-center gap-1 rounded-full border px-2 text-xs ${mine ? 'border-leaf bg-good text-ink' : 'border-line bg-surface text-body'} disabled:cursor-default`}>
            <span aria-hidden>{emoji}</span><span>{userIds.length}</span><span className="sr-only">{mine ? ', including you. Tap to remove yours.' : ''}</span>
          </button>
        })}
        {canInteract && <>
          <button type="button" onClick={() => setPicking((current) => !current)} aria-expanded={picking} aria-label="Add a reaction" className="press grid h-7 w-7 place-items-center rounded-full text-quiet hover:bg-inset hover:text-ink sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"><SmilePlus className="h-4 w-4" /></button>
          <button type="button" onClick={onReply} aria-label="Reply to this message" className="press grid h-7 w-7 place-items-center rounded-full text-quiet hover:bg-inset hover:text-ink sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"><Reply className="h-4 w-4" /></button>
        </>}
      </div>
      {picking && <div role="group" aria-label="Reactions" className="mt-1 flex flex-wrap gap-1 rounded-full border border-line bg-surface px-2 py-1 shadow-sm">
        {REACTIONS.map((emoji) => <button key={emoji} type="button" onClick={() => react(emoji)} className="press grid h-8 w-8 place-items-center rounded-full text-lg hover:bg-inset" aria-label={`React with ${emoji}`}>{emoji}</button>)}
      </div>}
      {error && <p role="alert" className="mt-1 text-xs text-danger">{error}</p>}
    </article>
  )
}

function Attachment({ message }: { message: ChatMessage }) {
  if (message.kind === 'cloud' && message.linkUrl) {
    let host = ''
    try { host = new URL(message.linkUrl).hostname.replace(/^www\./, '') } catch { host = '' }
    return <a href={message.linkUrl} target="_blank" rel="noopener noreferrer nofollow" className="mt-2 flex items-center gap-3 rounded-2xl border border-line bg-canvas px-3 py-2 hover:bg-inset">
      <Cloud className="h-5 w-5 shrink-0 text-leaf" />
      <span className="min-w-0"><span className="block truncate text-sm font-medium text-ink">{message.attachmentName ?? 'Shared link'}</span><span className="block truncate text-xs text-quiet">{host}</span></span>
    </a>
  }
  if (!['voice', 'file', 'image'].includes(message.kind)) return null
  if (!message.attachmentUrl) return <p className="mt-2 text-xs text-quiet">This file is no longer available.</p>

  if (message.kind === 'image') {
    return <a href={message.attachmentUrl} target="_blank" rel="noopener noreferrer" className="mt-2 block overflow-hidden rounded-2xl bg-inset">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={message.attachmentUrl} alt={message.body || message.attachmentName || 'Photo'} loading="lazy" className="max-h-80 w-full object-cover" />
    </a>
  }
  if (message.kind === 'voice') {
    return <div className="mt-2 flex items-center gap-2">
      <Mic className="h-4 w-4 shrink-0 text-leaf" aria-hidden />
      <audio controls preload="metadata" src={message.attachmentUrl} className="h-10 w-full min-w-48 max-w-72"><track kind="captions" /></audio>
      <span className="text-xs text-quiet">{formatDuration(message.durationMs)}</span>
    </div>
  }
  if (message.attachmentType?.startsWith('video/')) {
    return <video controls preload="metadata" src={message.attachmentUrl} className="mt-2 max-h-80 w-full rounded-2xl bg-inset"><track kind="captions" /></video>
  }
  if (message.attachmentType?.startsWith('audio/')) {
    return <audio controls preload="metadata" src={message.attachmentUrl} className="mt-2 h-10 w-full"><track kind="captions" /></audio>
  }
  return <a href={message.attachmentUrl} target="_blank" rel="noopener noreferrer" download={message.attachmentName ?? undefined} className="mt-2 flex items-center gap-3 rounded-2xl border border-line bg-canvas px-3 py-2 hover:bg-inset">
    <FileText className="h-5 w-5 shrink-0 text-leaf" />
    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-ink">{message.attachmentName ?? 'File'}</span><span className="block text-xs text-quiet">{formatBytes(message.attachmentSize)}</span></span>
    <Download className="h-4 w-4 shrink-0 text-quiet" aria-hidden />
  </a>
}
