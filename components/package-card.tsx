import Link from 'next/link'
import { MapPin, Star, Clock } from 'lucide-react'
import type { PackageListing } from '@/lib/supabase/queries'
import { GlassCard, GlassButton } from '@/components/liquid-glass'

const REGION_COLORS: Record<string, string> = {
  Johor: '#5B7A67',
  Kedah: '#B58A4A',
  Kelantan: '#A65D52',
  'Kuala Lumpur': '#5D6878',
  Malacca: '#C06C47',
  'Negeri Sembilan': '#3D7A78',
  Pahang: '#557A4C',
  Penang: '#B66B78',
  Perak: '#6D7F9A',
  Perlis: '#8A7653',
  Selangor: '#537B8C',
  Terengganu: '#4C8A80',
}

function stopLabel(stop: PackageListing['itinerary_summary'][number]): string {
  if (typeof stop === 'string') return stop
  return stop.label ?? stop.name ?? ''
}

export function PackageCard({ pkg }: { pkg: PackageListing }) {
  const tags = (pkg.kind === 'trail' ? [...new Set(pkg.trail_days.map((day) => day.village))] : (pkg.itinerary_summary ?? []).map(stopLabel))
    .filter(Boolean)
    .slice(0, 3)

  return (
    <GlassCard className="lift flex w-full flex-col overflow-hidden">
      <div className="relative aspect-[4/3] bg-sand-line/30 m-1.5 rounded-[1.4rem] overflow-hidden">
        {pkg.cover_image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={pkg.cover_image_url} alt={pkg.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
        ) : (
          <div
            className="flex h-full w-full flex-col justify-end p-5 text-white"
            style={{ backgroundColor: REGION_COLORS[pkg.location] ?? '#5B7A67' }}
          >
            <p className="text-xs font-medium uppercase text-white/70">Beyond Tropics</p>
            <p className="mt-1 text-lg font-semibold" style={{ fontFamily: 'var(--font-fraunces)' }}>{pkg.location}</p>
          </div>
        )}
        {pkg.is_active && (
          <span className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-forest/90 px-2.5 py-1 text-xs font-medium text-cream">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80]" />
            Open for booking
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          <h3
            className="text-lg font-semibold leading-tight text-ink"
            style={{ fontFamily: 'var(--font-fraunces)' }}
          >
            {pkg.title}
          </h3>
          <p className="mt-1 flex items-center gap-1 text-sm text-body/70">
            <MapPin className="h-3.5 w-3.5" /> {pkg.location}
          </p>
        </div>

        {pkg.muslim_friendly && <p className="text-xs font-medium text-leaf">Muslim-friendly: halal food and time to pray</p>}
        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full bg-sand-line/50 px-2.5 py-1 text-xs font-medium text-body"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto flex items-center justify-between pt-2">
          <div className="flex items-center gap-3 text-sm text-body/70">
            <span className="flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> {pkg.kind === 'trail' ? `${pkg.trail_days.length} days` : `${pkg.duration_hours}h`}
            </span>
            {pkg.totalReviews > 0 && (
              <span className="flex items-center gap-1">
                <Star className="h-3.5 w-3.5 fill-coral text-coral" />
                {pkg.averageRating.toFixed(1)} ({pkg.totalReviews})
              </span>
            )}
          </div>
          <p
            className="text-lg font-semibold text-coral"
            style={{ fontFamily: 'var(--font-fraunces)' }}
          >
            RM {pkg.base_price_rmy.toFixed(0)}
          </p>
        </div>

        {pkg.guideName && (
          pkg.agency_id || pkg.tg_id ? (
            <Link href={pkg.agency_id ? `/agencies/${pkg.agency_id}` : `/guides/${pkg.tg_id}`} className="text-xs text-body/60 hover:text-leaf hover:underline">
              Hosted by {pkg.guideName}
            </Link>
          ) : (
            <p className="text-xs text-body/60">Hosted by {pkg.guideName}</p>
          )
        )}
        <GlassButton asChild size="md" className="mt-1 w-full">
          {pkg.kind === 'trail' ? <Link href={`/trails/${pkg.id}`}>See the trail</Link> : <Link href={`/bookings/new?packageId=${pkg.id}`}>Request booking</Link>}
        </GlassButton>
      </div>
    </GlassCard>
  )
}
