'use client'

import { useActionState } from 'react'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { ArrowDown, UserPlus } from 'lucide-react'
import { addConversationGuest, sendConversationMessage, type MessageActionState } from '../actions'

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
  const roleByUser = new Map(members.map((member) => [member.userId, member.role]))

  return (
    <section className="border border-[#CFD4CC] bg-white">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E1E0D9] px-4 py-3">
        <p className="text-sm font-medium text-[#34483A]">{members.length} group members</p>
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => router.refresh()} className="inline-flex items-center gap-1.5 text-sm text-[#62776A] hover:text-[#163A2E]"><ArrowDown className="h-4 w-4" /> Refresh</button>
          <button type="button" onClick={() => setShowInvite((current) => !current)} className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2E7D5B] hover:underline"><UserPlus className="h-4 w-4" /> Add guest</button>
        </div>
      </header>

      {showInvite && <form action={inviteAction} className="flex flex-col gap-2 border-b border-[#E1E0D9] bg-[#F8F8F4] p-4 sm:flex-row sm:items-end">
        <input type="hidden" name="conversationId" value={conversationId} />
        <label className="flex-1 space-y-1 text-xs font-medium text-[#425349]">Guest account email<input name="email" type="email" required placeholder="guest@example.com" className={inputClass} /></label>
        <button type="submit" disabled={inviting} className="h-10 bg-[#2E7D5B] px-4 text-sm font-medium text-white hover:bg-[#245F47] disabled:opacity-50">{inviting ? 'Adding…' : 'Add to group'}</button>
        {inviteState.error && <p role="alert" className="text-sm text-[#A34738]">{inviteState.error}</p>}
        {inviteState.success && <p role="status" className="text-sm text-[#2E7D5B]">{inviteState.success}</p>}
      </form>}

      <div aria-live="polite" className="flex max-h-[58vh] min-h-72 flex-col gap-3 overflow-y-auto bg-[#F8F7F2] px-4 py-5">
        {messages.length ? messages.map((message) => {
          const own = message.senderId === currentUserId
          const role = roleByUser.get(message.senderId) ?? 'guest'
          return <article key={message.id} className={`max-w-[85%] border px-3 py-2.5 ${own ? 'self-end border-[#BFD2C1] bg-[#E8F0E7]' : 'self-start border-[#DADBD3] bg-white'}`}>
            <div className="flex items-center justify-between gap-5"><p className="text-xs font-semibold capitalize text-[#385543]">{own ? 'You' : role.replace('_', ' ')}</p><time className="text-[11px] text-[#858A81]">{new Intl.DateTimeFormat('en-MY', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(message.createdAt))}</time></div>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-5 text-[#3C4940]">{message.body}</p>
          </article>
        }) : <p className="m-auto max-w-sm text-center text-sm text-[#737A73]">The booking group is ready. Send a message to coordinate the tour.</p>}
      </div>

      <form action={sendAction} className="border-t border-[#E1E0D9] p-4">
        <input type="hidden" name="conversationId" value={conversationId} />
        <label htmlFor="message-body" className="sr-only">Write a message</label>
        <textarea id="message-body" name="body" required maxLength={4000} rows={3} placeholder="Message the guide and booking group…" className={inputClass} />
        <div className="mt-2 flex items-center justify-between gap-3">
          {sendState.error ? <p role="alert" className="text-sm text-[#A34738]">{sendState.error}</p> : <span className="text-xs text-[#81867E]">Messages are visible to booking group members.</span>}
          <button type="submit" disabled={sending} className="h-10 shrink-0 bg-[#163A2E] px-5 text-sm font-medium text-white hover:bg-[#27573F] disabled:opacity-50">{sending ? 'Sending…' : 'Send'}</button>
        </div>
      </form>
    </section>
  )
}

const inputClass = 'w-full border border-[#CFD4CC] bg-white px-3 py-2.5 text-sm text-[#25392C] placeholder:text-[#A0A69E] focus:border-[#3B765B] focus:outline-none focus:ring-2 focus:ring-[#3B765B]/15'
