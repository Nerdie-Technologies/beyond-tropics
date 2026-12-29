'use client'

import { useActionState } from 'react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ArrowDown, Languages, UserPlus } from 'lucide-react'
import { CHAT_LANGUAGES } from '@/lib/chat-translate'
import { addConversationGuest, sendConversationMessage, type MessageActionState } from '../actions'
import { useTranslations } from './use-translations'

export type ChatMember = { userId: string; role: string }
export type ChatMessage = { id: string; senderId: string; body: string; createdAt: string }
const initialState: MessageActionState = {}

export function ConversationChat({
  conversationId,
  currentUserId,
  members,
  messages,
}: {
  conversationId: string
  currentUserId: string
  members: ChatMember[]
  messages: ChatMessage[]
}) {
  const router = useRouter()
  const [sendState, sendAction, sending] = useActionState(sendConversationMessage, initialState)
  const [inviteState, inviteAction, inviting] = useActionState(addConversationGuest, initialState)
  const [showInvite, setShowInvite] = useState(false)
  const translations = useTranslations(messages.map((message) => ({ id: message.id, body: message.body, own: message.senderId === currentUserId })))
  const roleByUser = new Map(members.map((member) => [member.userId, member.role]))

  return (
    <section className="glass-panel">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-line-soft px-4 py-4">
        <p className="text-sm font-medium text-body">{members.length} group members</p>
        <div className="flex items-center gap-4">
          <button type="button" onClick={() => router.refresh()} className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowDown className="h-4 w-4" /> Refresh</button>
          <button type="button" onClick={() => setShowInvite((current) => !current)} className="inline-flex items-center gap-2 text-sm font-medium text-leaf hover:underline"><UserPlus className="h-4 w-4" /> Add guest</button>
        </div>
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

      {showInvite && <form action={inviteAction} className="flex flex-col gap-2 border-b border-line-soft bg-canvas p-4 sm:flex-row sm:items-end">
        <input type="hidden" name="conversationId" value={conversationId} />
        <label className="flex-1 space-y-1 text-xs font-medium text-soft">Guest account email<input name="email" type="email" required placeholder="guest@example.com" className={inputClass} /></label>
        <button type="submit" disabled={inviting} className="h-10 bg-leaf-fill px-4 text-sm font-medium text-white hover:bg-leaf-hover disabled:opacity-50 rounded-full press">{inviting ? 'Adding…' : 'Add to group'}</button>
        {inviteState.error && <p role="alert" className="text-sm text-danger">{inviteState.error}</p>}
        {inviteState.success && <p role="status" className="text-sm text-leaf">{inviteState.success}</p>}
      </form>}

      <div aria-live="polite" className="flex max-h-[58vh] min-h-72 flex-col gap-4 overflow-y-auto bg-canvas px-4 py-6">
        {messages.length ? messages.map((message) => {
          const own = message.senderId === currentUserId
          const role = roleByUser.get(message.senderId) ?? 'guest'
          return <article key={message.id} className={`max-w-[85%] lg:max-w-2xl rounded-3xl border px-4 py-2 ${own ? 'self-end rounded-br-md border-leaf bg-good' : 'self-start rounded-bl-md border-line bg-surface'}`}>
            <div className="flex items-center justify-between gap-6"><p className="text-xs font-semibold capitalize text-body">{own ? 'You' : role.replace('_', ' ')}</p><time className="text-xs text-faint">{new Intl.DateTimeFormat('en-MY', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(message.createdAt))}</time></div>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-5 text-body">{message.body}</p>
            {translations.translationOf(message.id) && <p lang={translations.language} dir="auto" className="mt-2 whitespace-pre-wrap break-words border-t border-line pt-2 text-sm leading-5 text-soft"><span className="sr-only">Translation: </span>{translations.translationOf(message.id)}</p>}
          </article>
        }) : <p className="m-auto max-w-sm text-center text-sm text-quiet">The booking group is ready. Send a message to coordinate the tour.</p>}
      </div>

      <form action={sendAction} className="border-t border-line-soft p-4">
        <input type="hidden" name="conversationId" value={conversationId} />
        <label htmlFor="message-body" className="sr-only">Write a message</label>
        <textarea id="message-body" name="body" required maxLength={4000} rows={3} placeholder="Message the guide and booking group…" className={inputClass} />
        <div className="mt-2 flex items-center justify-between gap-4">
          {sendState.error ? <p role="alert" className="text-sm text-danger">{sendState.error}</p> : <span className="text-xs text-faint">Messages are visible to booking group members.</span>}
          <button type="submit" disabled={sending} className="h-10 shrink-0 bg-brand px-6 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50 rounded-full press">{sending ? 'Sending…' : 'Send'}</button>
        </div>
      </form>
    </section>
  )
}

const inputClass = 'w-full border border-line bg-surface px-4 py-2 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15 rounded-xl'
