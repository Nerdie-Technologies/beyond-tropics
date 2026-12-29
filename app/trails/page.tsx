import { Suspense } from 'react'
import { PackageCard } from '@/components/package-card'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { getTrails } from '@/lib/supabase/queries'

export const metadata = { title: 'Kampung trails · Beyond Tropics', description: 'Trips of several days through Malaysian villages, with local guides and homestays.' }

export default function TrailsPage() {
  return (
    <div className="min-h-screen bg-canvas text-body">
      <SiteHeader />
      <main className="mx-auto min-h-[60vh] max-w-6xl px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Kampung trails</h1>
        <p className="mt-2 max-w-2xl text-sm text-quiet">Trips of several days from village to village. You walk with local guides and sleep in family homestays.</p>
        <Suspense fallback={<div className="skeleton mt-8 h-96" />}><TrailList /></Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}

async function TrailList() {
  const trails = await getTrails()
  return trails.length ? <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{trails.map((trail) => <PackageCard key={trail.id} pkg={trail} />)}</div> : (
    <div className="mt-8 border-y border-dashed border-line py-14 text-center">
      <p className="font-medium text-ink">No trails yet</p>
      <p className="mt-1 text-sm text-quiet">Trails appear here as soon as an agency publishes one.</p>
    </div>
  )
}
