import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'
import { ArrowLeft, AtSign, Clock, Globe, Mail, MapPin, MessageCircle, Phone, Store } from 'lucide-react'
import { BusinessCard } from '@/components/business-card'
import { DirectoryAdCard } from '@/components/directory-ad'
import { ShareButtons } from '@/components/share-buttons'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { displayUrl, instagramHref, mapsHref, PRICE_LEVELS, whatsappHref } from '@/lib/directory'
import { getBusinessBySlug, getDirectoryAds, searchBusinesses } from '@/lib/supabase/directory'
import { getSiteOrigin } from '@/lib/site-origin'

type Props = { params: Promise<{ slug: string }> }

const findBusiness = async (params: Props['params']) => getBusinessBySlug((await params).slug)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const business = await findBusiness(params)
  if (!business) return { title: 'Local businesses · Beyond Tropics' }
  return {
    title: `${business.name} · Beyond Tropics`,
    description: (business.tagline || business.description).slice(0, 160),
    openGraph: business.coverUrl ? { images: [business.coverUrl] } : undefined,
  }
}

export default function BusinessPage({ params }: Props) {
  return (
    <div className="min-h-screen bg-canvas text-body">
      <SiteHeader />
      <main className="mx-auto min-h-[60vh] max-w-5xl px-4 py-8 sm:px-6">
        <Link href="/directory" className="inline-flex items-center gap-2 text-sm text-quiet hover:text-ink"><ArrowLeft className="h-4 w-4" /> Local businesses</Link>
        <Suspense fallback={<div className="skeleton mt-6 h-[32rem]" />}><Business params={params} /></Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}

async function Business({ params }: Props) {
  const business = await findBusiness(params)
  if (!business) notFound()
  const [ads, sameCategory, origin] = await Promise.all([
    getDirectoryAds('business_page'),
    business.category ? searchBusinesses({ category: business.category.slug }) : Promise.resolve([]),
    getSiteOrigin(),
  ])
  const more = sameCategory.filter((item) => item.id !== business.id).slice(0, 3)
  const ad = ads[0]
  const price = PRICE_LEVELS.find((level) => level.value === business.priceLevel)
  const whatsapp = business.whatsapp ? whatsappHref(business.whatsapp) : null
  const instagram = business.instagram ? instagramHref(business.instagram) : null
  const place = [business.area, business.location].filter(Boolean).join(', ')

  return (
    <article className="mt-5">
      <div className="overflow-hidden rounded-3xl bg-leaf-fill">
        {business.coverUrl
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={business.coverUrl} alt="" className="aspect-[2/1] w-full object-cover" />
          : <div className="grid aspect-[3/1] place-items-center text-white/80"><Store className="h-10 w-10" /></div>}
      </div>

      <div className="mt-6 flex flex-wrap items-start gap-4">
        {business.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={business.logoUrl} alt={`${business.name} logo`} className="h-16 w-16 rounded-full border border-line bg-surface object-cover" />
        )}
        <div className="min-w-0 flex-1">
          {business.category && <Link href={`/directory?category=${business.category.slug}`} className="text-xs font-semibold uppercase text-clay hover:underline">{business.category.name}</Link>}
          <h1 className="mt-1 text-3xl font-semibold text-ink sm:text-4xl" style={{ fontFamily: 'var(--font-fraunces)' }}>{business.name}</h1>
          {business.tagline && <p className="mt-2 text-lg text-soft">{business.tagline}</p>}
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-soft">
            <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4 text-clay" />{place}</span>
            {price && <span title={price.detail}>{price.label} · {price.detail}</span>}
            {business.muslimFriendly && <span className="rounded-full bg-good px-2.5 py-0.5 text-xs font-medium text-leaf">Muslim-friendly</span>}
          </p>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
        <div className="min-w-0">
          {business.description && <p className="whitespace-pre-wrap text-base leading-7 text-body">{business.description}</p>}
          {business.photoUrls.length > 0 && (
            <ul aria-label="Photos" className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {business.photoUrls.map((url, index) => (
                <li key={url} className="aspect-square overflow-hidden rounded-2xl bg-inset">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`${business.name}, photo ${index + 1}`} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                </li>
              ))}
            </ul>
          )}
          <div className="mt-8"><ShareButtons url={`${origin}/directory/${business.slug}`} title={business.name} /></div>
        </div>

        <aside className="space-y-5">
          <div className="glass-panel space-y-3 p-5 text-sm">
            <h2 className="font-semibold text-ink">Visit or get in touch</h2>
            {business.address && <p className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-clay" /><a href={mapsHref(business.name, business.address)} target="_blank" rel="noopener noreferrer" className="text-leaf hover:underline">{business.address}</a></p>}
            {business.openingHours && <p className="flex gap-2 whitespace-pre-wrap"><Clock className="mt-0.5 h-4 w-4 shrink-0 text-clay" />{business.openingHours}</p>}
            {business.phone && <p className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-clay" /><a href={`tel:${business.phone.replace(/[^\d+]/g, '')}`} className="text-leaf hover:underline">{business.phone}</a></p>}
            {whatsapp && <p className="flex gap-2"><MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-clay" /><a href={whatsapp} target="_blank" rel="noopener noreferrer" className="text-leaf hover:underline">WhatsApp</a></p>}
            {business.email && <p className="flex gap-2"><Mail className="mt-0.5 h-4 w-4 shrink-0 text-clay" /><a href={`mailto:${business.email}`} className="break-all text-leaf hover:underline">{business.email}</a></p>}
            {business.website && <p className="flex gap-2"><Globe className="mt-0.5 h-4 w-4 shrink-0 text-clay" /><a href={business.website} target="_blank" rel="noopener noreferrer" className="break-all text-leaf hover:underline">{displayUrl(business.website)}</a></p>}
            {instagram && <p className="flex gap-2"><AtSign className="mt-0.5 h-4 w-4 shrink-0 text-clay" /><a href={instagram.href} target="_blank" rel="noopener noreferrer" className="text-leaf hover:underline">{instagram.label}</a></p>}
          </div>
          {ad && <DirectoryAdCard ad={ad} />}
        </aside>
      </div>

      {more.length > 0 && business.category && (
        <section aria-labelledby="more-title" className="mt-12 border-t border-line pt-8">
          <div className="flex items-end justify-between gap-4">
            <h2 id="more-title" className="text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>More {business.category.name.toLowerCase()}</h2>
            <Link href={`/directory?category=${business.category.slug}`} className="text-sm font-medium text-leaf hover:underline">See all</Link>
          </div>
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{more.map((item) => <BusinessCard key={item.id} business={item} />)}</div>
        </section>
      )}
    </article>
  )
}
