export const NOTIFICATION_CATEGORIES = ['messages', 'bookings', 'requests', 'renewals'] as const
export type NotificationCategory = (typeof NOTIFICATION_CATEGORIES)[number]
export type NotificationPrefs = Record<NotificationCategory, boolean>

export type NotificationItem = {
  id: string
  category: NotificationCategory
  title: string
  detail: string
  href: string
  at: string
}

/** Everything is on until the user turns it off. */
export function parseNotificationPrefs(value: unknown): NotificationPrefs {
  const saved = value && typeof value === 'object' ? value as Record<string, unknown> : {}
  return {
    messages: saved.messages !== false,
    bookings: saved.bookings !== false,
    requests: saved.requests !== false,
    renewals: saved.renewals !== false,
  }
}
