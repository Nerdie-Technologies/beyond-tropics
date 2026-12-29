import Link from 'next/link'
import { Star, ThumbsUp } from 'lucide-react'
import { setGuideRecommendation } from '@/app/guides/[id]/actions'

export type GuideSummary = {
  id: string
  name: string
  avatarUrl: string | null
  rating: number
  reviewCount: number
  languages: string[]
  recommended: boolean
  bookedWith: boolean
}

/** Where guests find guides and recommend them, those they booked first. */
export function GuideList({ guides }: { guides: GuideSummary[] }) {
  return (
    <section id="guides" aria-labelledby="guides-title" className="scroll-mt-24 border-t border-line py-8">
      <p className="text-xs font-semibold uppercase text-clay">Help other guests choose</p>
      <h2 id="guides-title" className="mt-1 text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Recommend a tour guide</h2>
      <p className="mt-2 text-sm text-quiet">Your picture appears on the guide’s profile. Your name does not.</p>
      {guides.length ? (
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {guides.map((guide) => (
            <li key={guide.id} className="glass-panel flex flex-col gap-4 p-5">
              <div className="flex items-center gap-3">
                <GuidePicture name={guide.name} src={guide.avatarUrl} />
                <div className="min-w-0">
                  <Link href={`/guides/${guide.id}`} className="font-medium text-ink hover:underline">{guide.name}</Link>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-quiet"><Star className="h-3.5 w-3.5 fill-coral text-coral" />{guide.rating.toFixed(1)} ({guide.reviewCount}) · {guide.languages.join(', ') || 'Languages not listed'}</p>
                  {guide.bookedWith && <p className="mt-0.5 text-xs font-medium text-leaf">You booked with this guide</p>}
                </div>
              </div>
              <form action={setGuideRecommendation.bind(null, guide.id, !guide.recommended)} className="mt-auto">
                <button type="submit" aria-pressed={guide.recommended} aria-label={guide.recommended ? `Stop recommending ${guide.name}` : `Recommend ${guide.name}`} className={`press inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border px-4 text-sm font-medium ${guide.recommended ? 'border-leaf bg-good text-leaf' : 'border-line bg-surface text-ink hover:border-leaf'}`}>
                  <ThumbsUp className="h-4 w-4" />{guide.recommended ? 'Recommended' : 'Recommend'}
                </button>
              </form>
            </li>
          ))}
        </ul>
      ) : <p className="mt-5 text-sm text-quiet">Verified guides will appear here.</p>}
    </section>
  )
}

function GuidePicture({ name, src }: { name: string; src: string | null }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" loading="lazy" decoding="async" className="h-12 w-12 shrink-0 rounded-full bg-inset object-cover" />
  }
  return <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-leaf-fill font-semibold text-white">{name.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').toUpperCase()}</span>
}
