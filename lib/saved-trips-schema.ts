import { z } from 'zod'
import type { SavedDay } from '@/lib/saved-trips'

/** Links stay inside the site: a tour's booking page or a guide's page. */
const suggestionSchema = z.object({
  kind: z.enum(['tour', 'guide']),
  href: z.string().regex(/^\/(bookings\/new\?packageId=|guides\/)[0-9a-f-]{36}$/i),
  label: z.string().max(200),
})

export const savedDaysSchema = z.array(z.object({
  heading: z.string().trim().max(160, 'Keep each day’s heading under 160 characters.'),
  activities: z.array(z.object({
    text: z.string().trim().min(1, 'Describe each activity, or remove it.').max(500, 'Keep each activity under 500 characters.'),
    suggestion: suggestionSchema.nullable(),
  })).max(20, 'Keep each day to 20 activities.'),
})).max(31)

/** Stored days, or none when they are not in the expected shape. */
export const readDays = (days: unknown): SavedDay[] => savedDaysSchema.safeParse(days).data ?? []
