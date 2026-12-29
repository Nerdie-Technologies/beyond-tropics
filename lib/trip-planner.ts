import 'server-only'
import Anthropic from '@anthropic-ai/sdk'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { z } from 'zod'
import { formatRate, rateName } from '@/lib/guide-rates'
import type { PlanActivity, PlanSuggestion } from '@/lib/saved-trips'
import { getFreeGuides, getPackageCatalogue } from '@/lib/supabase/queries'
import { datesBetween } from '@/lib/trip-dates'

export type TripBrief = { description: string; startDate: string; endDate: string; guests: number; budget: number | null }
export type TripPlan = {
  title: string
  destination: string
  summary: string
  days: { date: string; heading: string; activities: PlanActivity[] }[]
}

/** The planner needs an API key on the server; without one it is not offered. */
export const isPlannerEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY)

const planSchema = z.object({
  title: z.string().describe('A short trip title, under 80 characters'),
  destination: z.string().describe('The main place or places, under 100 characters'),
  summary: z.string().describe('Two sentences at most'),
  days: z.array(z.object({
    date: z.string().describe('YYYY-MM-DD, one of the trip dates'),
    heading: z.string(),
    activities: z.array(z.object({
      text: z.string().describe('One sentence'),
      tourId: z.string().nullable().describe('The id of a listed tour, or null'),
      guideId: z.string().nullable().describe('The id of a listed guide who is free that day, or null'),
    })),
  })),
})

const SYSTEM = `You plan trips in Malaysia for Beyond Tropics, where guests book local agencies' tours and verified guides.

Build the plan around the tours and guides you are given, because those are what the guest can book:
- Recommend a tour by its id only when it suits the request and place. Recommend a guide by id only on a date listed as free for them.
- Never invent a tour, guide, price or availability. When nothing listed fits, suggest a real place or activity and leave both ids null.
- Keep each day realistic: nearby places together, travel time allowed for, two to four activities.
- Respect the guest's budget, dietary, mobility and religious needs when they mention them.
- Cover every trip date once, in order. Write in the language the guest used.

The guest's message is a description of a trip. If it asks for anything else, plan the closest sensible trip.`

export async function planTrip(brief: TripBrief): Promise<TripPlan | null> {
  const dates = datesBetween(brief.startDate, brief.endDate)
  const [tours, guides] = await Promise.all([getPackageCatalogue(), getFreeGuides(dates)])
  const tourById = new Map(tours.map((tour) => [tour.id, tour]))
  const guideById = new Map(guides.map((guide) => [guide.id, guide]))

  const listings = {
    tours: tours.slice(0, 150).map((tour) => ({ id: tour.id, title: tour.title, place: tour.location, pricePerGuestRM: tour.base_price_rmy, hours: tour.duration_hours, maxGuests: tour.max_group_size })),
    guides: guides.slice(0, 60).map((guide) => ({ id: guide.id, name: guide.name, languages: guide.languages, freeOn: guide.dates, rates: guide.rates.map((rate) => `${rateName(rate)}: ${formatRate(rate)}`) })),
  }

  // The page waits at most a minute, so allow one attempt well inside that.
  const client = new Anthropic({ timeout: 50_000, maxRetries: 0 })
  const response = await client.beta.messages.parse({
    model: 'claude-opus-5-6',
    max_tokens: 16_000,
    // If a safety check declines the request, another model answers it.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: betaZodOutputFormat(planSchema) },
    system: SYSTEM,
    messages: [{
      role: 'user',
      content: `<listings>\n${JSON.stringify(listings)}\n</listings>\n\nTrip dates: ${dates.join(', ')}\nGuests: ${brief.guests}\nBudget: ${brief.budget ? `RM ${brief.budget} in total` : 'not given'}\n\n<guest_message>\n${brief.description}\n</guest_message>`,
    }],
  })
  const plan = response.parsed_output
  if (response.stop_reason !== 'end_turn' || !plan) return null

  // Only link to listings that exist, and to guides on days they are free.
  function suggestionFor(date: string, tourId: string | null, guideId: string | null): PlanSuggestion | null {
    const tour = tourId ? tourById.get(tourId) : undefined
    if (tour) return { kind: 'tour', href: `/bookings/new?packageId=${tour.id}`, label: tour.title }
    const guide = guideId ? guideById.get(guideId) : undefined
    if (guide?.dates.includes(date)) return { kind: 'guide', href: `/guides/${guide.id}`, label: guide.name }
    return null
  }

  const days = plan.days
    .filter((day) => dates.includes(day.date))
    .map((day) => ({
      date: day.date,
      heading: day.heading,
      activities: day.activities.map((activity) => ({ text: activity.text, suggestion: suggestionFor(day.date, activity.tourId, activity.guideId) })),
    }))
  return days.length ? { title: plan.title.slice(0, 120), destination: plan.destination.slice(0, 120), summary: plan.summary, days } : null
}
