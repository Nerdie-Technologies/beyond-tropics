'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Copy, ExternalLink, MessageCircle, Share2 } from 'lucide-react'
import { outlineClass, primaryClass } from '@/components/form-classes'

/** Opens the device's own share menu (chats, Instagram, email…) or copies the link. */
export function ShareButtons({ url, title, showOpen }: { url: string; title: string; showOpen?: boolean }) {
  const [message, setMessage] = useState('')

  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setMessage('Link copied.')
    } catch {
      setMessage(`Copy this link: ${url}`)
    }
  }
  async function share() {
    if (!navigator.share) return copy()
    try {
      await navigator.share({ title, url })
    } catch (error) {
      // Closing the share menu is not a problem.
      if (!(error instanceof DOMException && error.name === 'AbortError')) await copy()
    }
  }

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={() => void share()} className={primaryClass}><Share2 className="h-4 w-4" /> Share</button>
        <button type="button" onClick={() => void copy()} className={outlineClass}><Copy className="h-4 w-4" /> Copy link</button>
        <a href={`https://wa.me/?text=${encodeURIComponent(`${title} ${url}`)}`} target="_blank" rel="noreferrer" className={outlineClass}><MessageCircle className="h-4 w-4" /> WhatsApp</a>
        {showOpen && <Link href={new URL(url).pathname} className={outlineClass}><ExternalLink className="h-4 w-4" /> Open the page</Link>}
      </div>
      <p aria-live="polite" className="mt-2 break-all text-sm text-leaf">{message}</p>
    </div>
  )
}
