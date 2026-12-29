'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Bell, CalendarCheck, Handshake, MessageCircle, type LucideIcon } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'
import { iconButtonClass, type HeaderTone } from '@/components/icon-button'
import type { NotificationCategory } from '@/lib/notifications'
import { getNotifications, getServerNotifications, markNotificationsSeen, refreshNotifications, subscribeToNotifications } from '@/lib/notification-store'

const ICONS: Record<NotificationCategory, LucideIcon> = {
  messages: MessageCircle,
  bookings: CalendarCheck,
  requests: Handshake,
}
const timeFormat = new Intl.DateTimeFormat('en-MY', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

export function NotificationBell({ tone }: { tone: HeaderTone }) {
  const { items, unread, status } = useSyncExternalStore(subscribeToNotifications, getNotifications, getServerNotifications)
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  // Also covers items that arrive while the panel is already open.
  useEffect(() => {
    if (open) markNotificationsSeen()
  }, [open, items])

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        title="Notifications"
        className={iconButtonClass(tone)}
      >
        <Bell className="h-5 w-5" />
        <AnimatePresence>
          {unread > 0 && (
            <m.span key="badge" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-coral-fill px-1 text-[10px] font-semibold leading-none text-white">
              {unread > 9 ? '9+' : unread}
            </m.span>
          )}
        </AnimatePresence>
      </button>

      <AnimatePresence>
        {open && (
          <m.section
            key="panel"
            aria-label="Notifications"
            initial={{ opacity: 0, scale: 0.94, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -4, transition: { duration: 0.12 } }}
            className="absolute -right-12 top-12 z-50 w-[min(92vw,22rem)] origin-top-right overflow-hidden rounded-3xl border border-line bg-surface text-body shadow-2xl md:right-0"
          >
            <div className="flex items-center justify-between border-b border-line-soft px-4 py-3">
              <h2 className="font-semibold text-ink">Notifications</h2>
              <Link href="/settings#notifications" onClick={() => setOpen(false)} className="text-xs font-medium text-leaf hover:underline">Preferences</Link>
            </div>
            <ul className="max-h-[60vh] overflow-y-auto">
              {items.map((item) => {
                const Icon = ICONS[item.category]
                return (
                  <li key={item.id}>
                    <Link href={item.href} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-3 hover:bg-inset">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-good text-leaf"><Icon className="h-4 w-4" /></span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-ink">{item.title}</span>
                        <span className="mt-0.5 block truncate text-xs text-quiet">{item.detail}</span>
                        <time dateTime={item.at} className="mt-0.5 block text-xs text-faint">{timeFormat.format(new Date(item.at))}</time>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
            {items.length === 0 && (
              <div className="px-4 py-8 text-center text-sm text-quiet">
                {status === 'loading' && 'Checking for updates…'}
                {status === 'ready' && 'Nothing new in the last two weeks.'}
                {status === 'error' && <>Notifications could not be loaded. <button type="button" onClick={() => void refreshNotifications(true)} className="font-medium text-leaf hover:underline">Try again</button></>}
              </div>
            )}
          </m.section>
        )}
      </AnimatePresence>
    </div>
  )
}
