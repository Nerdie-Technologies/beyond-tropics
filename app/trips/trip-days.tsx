import Link from 'next/link'
import { MapPinned, UserRound } from 'lucide-react'
import type { PlanSuggestion, TripDetails } from '@/lib/saved-trips'
import { addDays, formatDay } from '@/lib/trip-dates'

/** A trip's days, with links to the tours and guides in it. */
export function TripDays({ trip }: { trip: Pick<TripDetails, 'startDate' | 'days'> }) {
  return (
    <ol className="mt-5 space-y-5">
      {trip.days.map((day, index) => (
        <li key={index} className="border-l-2 border-leaf pl-4">
          <p className="text-xs font-semibold uppercase text-clay">{formatDay(addDays(trip.startDate, index))}</p>
          {day.heading && <h4 className="mt-0.5 font-medium text-ink">{day.heading}</h4>}
          {day.activities.length ? (
            <ul className="mt-2 space-y-2">
              {day.activities.map((activity, position) => (
                <li key={position} className="text-sm text-body">{activity.text}{activity.suggestion && <SuggestionLink suggestion={activity.suggestion} />}</li>
              ))}
            </ul>
          ) : <p className="mt-1 text-sm text-quiet">Nothing planned yet.</p>}
        </li>
      ))}
    </ol>
  )
}

function SuggestionLink({ suggestion }: { suggestion: PlanSuggestion }) {
  const isTour = suggestion.kind === 'tour'
  const Icon = isTour ? MapPinned : UserRound
  return (
    <Link href={suggestion.href} className="mt-1 flex w-fit items-center gap-1.5 rounded-full bg-good px-3 py-1 text-xs font-medium text-leaf hover:underline">
      <Icon className="h-3.5 w-3.5" />{isTour ? 'Book' : 'Guide'}: {suggestion.label}
    </Link>
  )
}
