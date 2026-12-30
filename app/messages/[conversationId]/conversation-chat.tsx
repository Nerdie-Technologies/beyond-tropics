'use client'

import { useActionState, useCallback, useEffect, useRef, useState, useTransition } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowDown, Languages, Lock, LockOpen, UserPlus } from 'lucide-react'
import { CHAT_LANGUAGES } from '@/lib/chat-translate'
import { messagePreview, type MessageKind } from '@/lib/chat'
import { addConversationGuest, markConversationRead, setConversationClosed, type MessageActionState } from '../actions'
import { Composer, inputClass, type ReplyTarget } from './composer'
import { MessageBubble } from './message-bubble'
import { useTranslations } from './use-translations'

export type ChatMember = { userId: string; role: string; name: string; avatarUrl: string | null; lastReadAt: string | null }
export type ChatMessage = {
  id: string
  senderId: string
  body: string
  createdAt: string
  kind: MessageKind
  attachmentUrl: string | null
  attachmentName: string | null
  attachmentType: string | null
  attachmentSize: number | null
  durationMs: number | null
  linkUrl: string | null
  replyTo: { id: string; senderId: string | null; preview: string } | null
  reactions: { emoji: string; userId: string }[]
}
export type ChatState = {
  /** False until migration 029 is applied; the chat then works as it did before. */
  upgraded: boolean
  closedAt: string | null
  closeReason: string | null
  reopenedForBookingId: string | null
  /** The guide or agency hosting the trip, or an administrator. */
  canManage: boolean
}

const initialState: MessageActionState = {}
const REFRESH_MS = 10_000

const PAUSE_REASONS: Record<string, string> = {
  trip_completed: 'The trip is finished, so this chat is paused. It opens again if you book with this host again.',
  trip_cancelled: 'The booking was cancelled, so this chat is paused. It opens again if you book with this host again.',
  host: 'The host paused this chat after the trip. It opens again if you book with them again.',
  admin: 'Beyond Tropics paused this chat.',
}

export function ConversationChat({
  conversationId,
  currentUserId,
  members,
  messages,
  state,
}: {
  conversationId: string
  currentUserId: string
  members: ChatMember[]
  messages: ChatMessage[]
  state: ChatState
}) {
  const router = useRouter()
  const [inviteState, inviteAction, inviting] = useActionState(addConversationGuest, initialState)
  const [showInvite, setShowInvite] = useState(false)
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null)
  const [manageError, setManageError] = useState('')
  const [managing, startManaging] = useTransition()
  const listRef = useRef<HTMLDivElement>(null)
  const translations = useTranslations(messages.filter((message) => message.body.trim()).map((message) => ({ id: message.id, body: message.body, own: message.senderId === currentUserId })))
  const memberById = new Map(members.map((member) => [member.userId, member]))
  const paused = Boolean(state.closedAt)
  const lastId = messages.at(-1)?.id ?? ''

  // New messages arrive by refreshing every few seconds while the page is in view.
  useEffect(() => {
    const timer = window.setInterval(() => { if (document.visibilityState === 'visible') router.refresh() }, REFRESH_MS)
    return () => window.clearInterval(timer)
  }, [router])

  // Opening the chat, and each new message, counts as reading it.
  useEffect(() => {
    if (!state.upgraded || document.visibilityState !== 'visible') return
    void markConversationRead(conversationId).catch(() => {})
  }, [conversationId, lastId, state.upgraded])

  // Keep the newest message in view as messages arrive.
  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [lastId])

  const clearReply = useCallback(() => setReplyTo(null), [])

  function jumpTo(id: string) {
    const target = document.getElementById(`message-${id}`)
    if (!target) return
    target.scrollIntoView({ behavior: 'smooth', block: 'center' })
    target.classList.add('ring-2', 'ring-clay/50', 'rounded-3xl')
    window.setTimeout(() => target.classList.remove('ring-2', 'ring-clay/50', 'rounded-3xl'), 1600)
  }

  function togglePaused() {
    if (!paused && !window.confirm('Pause this chat? Nobody can send messages until it is opened again.')) return
    setManageError('')
    startManaging(async () => {
      const result = await setConversationClosed(conversationId, !paused).catch(() => ({ error: 'The chat could not be updated. Try again.' }))
      if (result.error) setManageError(result.error)
    })
  }

  return (
    <section className="glass-panel">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line-soft px-4 py-4">
        <p className="text-sm font-medium text-body">{members.length} group members{paused && <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-inset px-2 py-0.5 text-xs text-soft"><Lock className="h-3 w-3" /> Paused</span>}</p>
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" onClick={() => router.refresh()} className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowDown className="h-4 w-4" /> Refresh</button>
          {!paused && <button type="button" onClick={() => setShowInvite((current) => !current)} className="inline-flex items-center gap-2 text-sm font-medium text-leaf hover:underline"><UserPlus className="h-4 w-4" /> Add guest</button>}
          {state.upgraded && state.canManage && <button type="button" disabled={managing} onClick={togglePaused} className="inline-flex items-center gap-2 text-sm font-medium text-body hover:text-ink disabled:opacity-50">
            {paused ? <><LockOpen className="h-4 w-4" /> Open chat again</> : <><Lock className="h-4 w-4" /> Pause chat</>}
          </button>}
        </div>
        {manageError && <p role="alert" className="w-full text-sm text-danger">{manageError}</p>}
      </header>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line-soft px-4 py-4 text-sm">
        {translations.supported === false ? <p className="text-xs text-quiet">Translation works in Chrome and Edge on a computer or Android phone. In other browsers, use the browser’s own page translation.</p> : <>
          <label className="flex items-center gap-2 text-soft"><Languages className="h-4 w-4" /> Translate messages to
            <select value={translations.language} disabled={!translations.supported} onChange={(event) => translations.choose(event.target.value)} className="h-10 rounded-xl border border-line bg-surface px-2 text-sm text-ink focus:border-leaf focus:outline-none">
              <option value="">Off</option>
              {CHAT_LANGUAGES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
            </select>
          </label>
          {translations.needsTap && <button type="button" onClick={translations.retry} className="font-medium text-leaf hover:underline">Download this language</button>}
          <span aria-live="polite" className="text-xs text-quiet">{translations.status}</span>
        </>}
      </div>

      {showInvite && !paused && <form action={inviteAction} className="flex flex-col gap-2 border-b border-line-soft bg-canvas p-4 sm:flex-row sm:items-end">
        <input type="hidden" name="conversationId" value={conversationId} />
        <label className="flex-1 space-y-1 text-xs font-medium text-soft">Guest account email<input name="email" type="email" required placeholder="guest@example.com" className={inputClass} /></label>
        <button type="submit" disabled={inviting} className="h-10 bg-leaf-fill px-4 text-sm font-medium text-white hover:bg-leaf-hover disabled:opacity-50 rounded-full press">{inviting ? 'Adding…' : 'Add to group'}</button>
        {inviteState.error && <p role="alert" className="text-sm text-danger">{inviteState.error}</p>}
        {inviteState.success && <p role="status" className="text-sm text-leaf">{inviteState.success}</p>}
      </form>}

      {!paused && state.reopenedForBookingId && <p className="border-b border-line-soft bg-good/60 px-4 py-2 text-xs text-body">This chat opened again because of a new booking. <Link href={`/bookings/${state.reopenedForBookingId}`} className="font-medium text-leaf hover:underline">See the new trip</Link></p>}

      <div ref={listRef} aria-live="polite" className="flex max-h-[58vh] min-h-72 flex-col gap-4 overflow-y-auto bg-canvas px-4 py-6">
        {messages.length ? messages.map((message, index) => {
          const own = message.senderId === currentUserId
          const isLastOwn = own && !messages.slice(index + 1).some((later) => later.senderId === currentUserId)
          return <MessageBubble
            key={message.id}
            conversationId={conversationId}
            message={message}
            own={own}
            sender={memberById.get(message.senderId)}
            members={members}
            currentUserId={currentUserId}
            translation={translations.translationOf(message.id)}
            translationLanguage={translations.language}
            canInteract={state.upgraded && !paused}
            showReceipts={state.upgraded && isLastOwn}
            onReply={() => setReplyTo({ id: message.id, name: own ? 'yourself' : memberById.get(message.senderId)?.name ?? 'a member', preview: messagePreview(message) })}
            onJump={jumpTo}
          />
        }) : <p className="m-auto max-w-sm text-center text-sm text-quiet">The booking group is ready. Send a message to coordinate the tour.</p>}
      </div>

      {paused
        ? <div className="flex items-start gap-3 border-t border-line-soft p-4 text-sm text-soft"><Lock className="mt-0.5 h-4 w-4 shrink-0" /><p>{PAUSE_REASONS[state.closeReason ?? ''] ?? 'This chat is paused.'}{state.canManage && state.closeReason !== 'admin' ? ' You can open it again at any time.' : ''}</p></div>
        : <Composer conversationId={conversationId} currentUserId={currentUserId} replyTo={replyTo} onClearReply={clearReply} upgraded={state.upgraded} />}
    </section>
  )
}
