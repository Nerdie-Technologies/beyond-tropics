'use client'

import { useState, useSyncExternalStore, useTransition } from 'react'
import * as m from 'motion/react-m'
import { NOTIFICATION_CATEGORIES, type NotificationCategory, type NotificationPrefs } from '@/lib/notifications'
import { browserAlertsEnabled, refreshNotifications, setBrowserAlerts } from '@/lib/notification-store'
import { saveNotificationPrefs } from './actions'

const BOOKING_DETAIL: Record<string, string> = {
  explorer: 'When a host confirms, cancels or completes your booking',
  tour_guide: 'When a guest asks to book one of your tours',
  agency: 'When a guest asks to book one of your tours',
}
const REQUEST_COPY: Record<string, { label: string; detail: string }> = {
  explorer: { label: 'Offers', detail: 'When a guide or agency answers your trip request' },
  tour_guide: { label: 'Requests', detail: 'When a guest posts a trip request or an agency wants to book you' },
  agency: { label: 'Requests', detail: 'When a guest posts a trip request or a guide answers yours' },
  admin: { label: 'Reviews to do', detail: 'When a guide or agency is waiting for approval' },
}

function rowFor(category: NotificationCategory, role: string) {
  if (category === 'messages') return { label: 'Messages', detail: 'When someone writes in one of your booking chats' }
  if (category === 'bookings') return BOOKING_DETAIL[role] ? { label: 'Bookings', detail: BOOKING_DETAIL[role] } : null
  if (category === 'renewals') return role === 'tour_guide' ? { label: 'Licence renewals', detail: 'When a certification or licence on your dashboard is close to expiring, and again in its last week' } : null
  return REQUEST_COPY[role] ?? null
}

const subscribeToNothing = () => () => {}

export function NotificationSettings({ initial, role }: { initial: NotificationPrefs; role: string | null }) {
  const [prefs, setPrefs] = useState(initial)
  const [error, setError] = useState('')
  const [saving, startSaving] = useTransition()

  function toggle(category: NotificationCategory) {
    const previous = prefs
    const next = { ...prefs, [category]: !prefs[category] }
    setPrefs(next)
    setError('')
    startSaving(async () => {
      const result = await saveNotificationPrefs(next).catch(() => ({ error: 'You appear to be offline. Try again.' }))
      if (result.error) {
        setPrefs(previous)
        setError(result.error)
      } else {
        await refreshNotifications(true)
      }
    })
  }

  return (
    <div className="divide-y divide-line-soft">
      {NOTIFICATION_CATEGORIES.map((category) => {
        const row = rowFor(category, role ?? '')
        return row && <Toggle key={category} {...row} checked={prefs[category]} disabled={saving} onChange={() => toggle(category)} />
      })}
      <BrowserAlerts />
      {error && <p role="alert" className="pt-4 text-sm text-danger">{error}</p>}
    </div>
  )
}

function BrowserAlerts() {
  const supported = useSyncExternalStore(subscribeToNothing, () => 'Notification' in window, () => true)
  const saved = useSyncExternalStore(subscribeToNothing, browserAlertsEnabled, () => false)
  const [choice, setChoice] = useState<boolean | null>(null)
  const [blocked, setBlocked] = useState(false)
  const on = choice ?? saved

  async function change() {
    if (on) {
      setBrowserAlerts(false)
      setChoice(false)
      return
    }
    const permission = await Notification.requestPermission()
    setBlocked(permission !== 'granted')
    if (permission !== 'granted') return
    setBrowserAlerts(true)
    setChoice(true)
  }

  const detail = !supported
    ? 'This browser does not support pop-up alerts'
    : blocked
      ? 'Your browser is blocking alerts. Allow notifications for this site in its settings, then try again.'
      : 'Pop-up alerts on this device while Beyond Tropics is open in a tab'
  return <Toggle label="Browser alerts" detail={detail} checked={on} disabled={!supported} onChange={() => void change()} />
}

function Toggle({ label, detail, checked, disabled, onChange }: { label: string; detail: string; checked: boolean; disabled?: boolean; onChange: () => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-4 first:pt-0">
      <span>
        <span className="block text-sm font-medium text-ink">{label}</span>
        <span className="mt-0.5 block text-sm text-quiet">{detail}</span>
      </span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={onChange} className="peer sr-only" />
      <span aria-hidden="true" className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-leaf peer-focus-visible:ring-offset-2 ${checked ? 'bg-leaf-fill' : 'bg-faint/50'}`}>
        <m.span initial={false} animate={{ x: checked ? 20 : 0 }} className="h-5 w-5 rounded-full bg-white shadow-sm" />
      </span>
    </label>
  )
}
