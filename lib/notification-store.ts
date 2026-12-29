import type { NotificationItem } from '@/lib/notifications'

type Snapshot = { items: NotificationItem[]; unread: number; status: 'loading' | 'ready' | 'error' }

const POLL_MS = 60_000
const FRESH_MS = 45_000
const ALERTS_KEY = 'browser-alerts'
const EMPTY: Snapshot = { items: [], unread: 0, status: 'loading' }

let snapshot = EMPTY
let viewerId = ''
let fetchedAt = 0
let inFlight = false
let timer: ReturnType<typeof setInterval> | undefined
const listeners = new Set<() => void>()

function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Storage can be unavailable in private browsing.
  }
}

const seenKey = () => `notifications-seen:${viewerId}`
const alertedKey = () => `notifications-alerted:${viewerId}`

function publish(items: NotificationItem[], status: Snapshot['status']) {
  const seenAt = Number(read(seenKey()) ?? 0)
  snapshot = { items, status, unread: items.filter((item) => Date.parse(item.at) > seenAt).length }
  listeners.forEach((listener) => listener())
}

export function browserAlertsEnabled() {
  return typeof Notification !== 'undefined' && Notification.permission === 'granted' && read(ALERTS_KEY) === 'on'
}

export function setBrowserAlerts(on: boolean) {
  write(ALERTS_KEY, on ? 'on' : 'off')
}

/** Shows items that arrived since the last check, once across all open tabs. */
function alertNewItems(items: NotificationItem[]) {
  const previous = read(alertedKey())
  const newest = items.reduce((latest, item) => Math.max(latest, Date.parse(item.at)), Number(previous ?? 0))
  write(alertedKey(), String(newest))
  // The first check only sets the starting point.
  if (previous === null || !browserAlertsEnabled()) return
  for (const item of items.filter((candidate) => Date.parse(candidate.at) > Number(previous)).slice(0, 3)) {
    try {
      const alert = new Notification(item.title, { body: item.detail, tag: item.id })
      alert.onclick = () => {
        window.focus()
        window.location.assign(item.href)
      }
    } catch {
      // Android browsers only allow alerts from a service worker.
      return
    }
  }
}

export async function refreshNotifications(force = false) {
  if (inFlight || (!force && Date.now() - fetchedAt < FRESH_MS)) return
  inFlight = true
  try {
    const response = await fetch('/api/notifications')
    if (!response.ok) throw new Error('Could not load notifications.')
    const body = await response.json() as { viewerId: string; items: NotificationItem[] }
    viewerId = body.viewerId
    fetchedAt = Date.now()
    alertNewItems(body.items)
    publish(body.items, 'ready')
  } catch {
    publish(snapshot.items, 'error')
  } finally {
    inFlight = false
  }
}

export function markNotificationsSeen() {
  if (!viewerId || !snapshot.items.length) return
  write(seenKey(), String(Math.max(...snapshot.items.map((item) => Date.parse(item.at)))))
  publish(snapshot.items, snapshot.status)
}

function onVisible() {
  if (!document.hidden) void refreshNotifications()
}

export function subscribeToNotifications(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) {
    // Hidden tabs stay quiet unless the user asked for browser alerts.
    timer = setInterval(() => {
      if (!document.hidden || browserAlertsEnabled()) void refreshNotifications(true)
    }, POLL_MS)
    document.addEventListener('visibilitychange', onVisible)
  }
  void refreshNotifications()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }
}

export const getNotifications = () => snapshot
export const getServerNotifications = () => EMPTY
