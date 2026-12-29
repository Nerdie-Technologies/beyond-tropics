import { Suspense } from 'react'
import { PackageCard } from '@/components/package-card'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { getTrails } from '@/lib/supabase/queries'

export const metadata = { title: 'Kampung trails · Beyond Tropics', description: 'Trips of several days through Malaysian villages, with local guides and homestays.' }

export default function TrailsPage() {
  return (
    <div className="min-h-screen text-body">
      <SiteHeader />
      <main className="page-shell min-h-[60vh] py-10">
        <h1 className="type-h1 text-ink">Kampung trails</h1>
        <p className="type-lead mt-2 max-w-3xl text-soft">Trips of several days from village to village. You walk with local guides and sleep in family homestays.</p>
        <Suspense fallback={<div className="skeleton mt-8 h-96" />}><TrailList /></Suspense>
      </main>
      <SiteFooter />
    </div>
  )
}

async function TrailList() {
  const trails = await getTrails()
  return trails.length ? <div className="card-grid mt-8">{trails.map((trail) => <PackageCard key={trail.id} pkg={trail} />)}</div> : (
    <div className="mt-8 border-y border-dashed border-line py-16 text-center">
      <p className="font-medium text-ink">No trails yet</p>
      <p className="mt-1 text-sm text-quiet">Trails appear here as soon as an agency publishes one.</p>
    </div>
  )
}
