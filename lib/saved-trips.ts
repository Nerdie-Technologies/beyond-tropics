import { addDays, formatDay } from '@/lib/trip-dates'

export type PlanSuggestion = { kind: 'tour' | 'guide'; href: string; label: string }
export type PlanActivity = { text: string; suggestion: PlanSuggestion | null }
export type SavedDay = { heading: string; activities: PlanActivity[] }
export type TripDetails = {
  title: string
  destination: string
  summary: string
  startDate: string
  endDate: string
  guests: number
  budget: number | null
  /** One per day, in order from the start date. */
  days: SavedDay[]
}
export type SavedTrip = TripDetails & { id: string }

/** The plan as plain text, for a trip request's details. */
export const tripText = (trip: Pick<TripDetails, 'summary' | 'startDate' | 'days'>) => [
  trip.summary,
  ...trip.days.map((day, index) => [
    `${formatDay(addDays(trip.startDate, index))}${day.heading ? `: ${day.heading}` : ''}`,
    ...day.activities.map((activity) => `- ${activity.text}${activity.suggestion ? ` (${activity.suggestion.label})` : ''}`),
  ].join('\n')),
].filter(Boolean).join('\n\n').slice(0, 4000)
