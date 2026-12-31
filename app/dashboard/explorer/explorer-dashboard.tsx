'use client'

import Link from 'next/link'
import { ArrowRight, Compass, MapPin, UserRound, Users } from 'lucide-react'
import { PackageCard } from '@/components/package-card'
import { PackageCarousel } from '@/components/package-carousel'
import type { PackageListing } from '@/lib/supabase/queries'
import { ProfilePhotoManager } from '@/components/profile-photo-manager'
import { SupportNote } from '@/components/contact-details-form'
import { GuideList, type GuideSummary } from './guide-list'

type ExplorerProfile = {
  name: string
  phone: string
  avatarUrl: string | null
  avatarPath: string | null
  age: number
  country: string
  travelStyle: string
  visitDate: string
  destinations: string
  ageRange: string
  groupType: 'individual' | 'group'
  dietary: string
  specialRequirements: string
  budget: number | null
  numPax: number
}

export function ExplorerDashboard({ profile, packages, guides }: { profile: ExplorerProfile; packages: PackageListing[]; guides: GuideSummary[] }) {
  return (
    <div className="min-h-screen text-body">
      <main className="page-shell py-8 lg:py-12">
        <section className="flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-center">
          <ProfilePhotoManager name={profile.name} avatarUrl={profile.avatarUrl} avatarPath={profile.avatarPath} />
          <div className="min-w-0 flex-1">
            <p className="type-eyebrow text-clay">Guest profile</p>
            <h1 className="type-h1 mt-1 text-ink">{profile.name}</h1>
            <p className="mt-2 text-sm text-soft">{profile.country} · {capitalize(profile.travelStyle)} traveler</p>
          </div>
          <Link href="/packages" className="inline-flex h-10 items-center gap-2 bg-coral-fill px-4 text-sm font-medium text-white hover:bg-coral-hover rounded-full press">Find a tour <Compass className="h-4 w-4" /></Link>
        </section>

        <section className="grid gap-8 py-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
          <div>
            <p className="type-eyebrow text-quiet">Your travel brief</p>
            <h2 className="type-h2 mt-1 text-ink">What you&apos;re looking for</h2>
            <p className="mt-4 flex items-start gap-2 text-xl font-medium text-ink">
              <MapPin className="mt-1 h-5 w-5 shrink-0 text-clay" />
              {profile.destinations || 'Add destinations to shape your recommendations'}
            </p>
            <div className="mt-6 grid gap-0 border-y border-line sm:grid-cols-2">
              <BriefItem label="Travel dates" value={profile.visitDate ? new Intl.DateTimeFormat('en-MY', { dateStyle: 'medium' }).format(new Date(`${profile.visitDate}T12:00:00`)) : 'Not set'} />
              <BriefItem label="Group" value={`${profile.groupType === 'group' ? 'Group' : 'Individual'} · ${profile.numPax} ${profile.numPax === 1 ? 'guest' : 'guests'}`} />
              <BriefItem label="Age range" value={profile.ageRange || 'Not specified'} />
              <BriefItem label="Budget per guest" value={profile.budget === null ? 'Flexible' : `RM ${Math.round(profile.budget).toLocaleString('en-MY')}`} />
              <BriefItem label="Dietary" value={profile.dietary || 'No requirements listed'} />
              <BriefItem label="Other needs" value={profile.specialRequirements || 'No extra requirements'} />
            </div>
          </div>
          <YourDetails phone={profile.phone} />
        </section>

        <GuideList guides={guides} />

        <section className="border-t border-line pt-8">
          <PackageCarousel
            title="Tour ideas"
            subtitle={packages.length > 0 ? `${packages.length} tours match your brief` : undefined}
            showAllLink="/packages"
            emptyState={
              <div className="px-4 sm:px-6 py-8 text-center">
                <p className="rounded-lg border border-dashed border-line p-8 text-center text-sm text-quiet inline-block">
                  Tours will appear here as local guides publish packages.
                </p>
              </div>
            }
          >
            {packages.map((pkg) => <PackageCard key={pkg.id} pkg={pkg} />)}
          </PackageCarousel>
        </section>

        <section className="mt-10 flex flex-col gap-4 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm text-soft"><Users className="h-4 w-4 text-clay" /> Your details stay private and are shared with guides only when you request a booking.</div>
          <Link href="/packages" className="inline-flex items-center gap-1 text-sm font-medium text-leaf">Explore destinations <ArrowRight className="h-4 w-4" /></Link>
        </section>
      </main>
    </div>
  )
}

/** Where the guest's details live, and who changes the ones they cannot. */
function YourDetails({ phone }: { phone: string }) {
  return (
    <aside aria-labelledby="your-details-title" className="glass-panel self-start p-4 sm:p-6">
      <p className="type-eyebrow text-clay">Your details</p>
      <h2 id="your-details-title" className="mt-1 font-medium text-ink">Profile and trip preferences</h2>
      <p className="mt-2 text-sm text-soft">{phone ? `Phone ${phone}. ` : ''}You can change your email and phone number on your profile.</p>
      <Link href="/dashboard/explorer/profile#contact" className="mt-4 inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-sm font-medium text-ink hover:bg-ink/10 press"><UserRound className="h-4 w-4" /> Go to my profile</Link>
      <div className="mt-4"><SupportNote /></div>
    </aside>
  )
}

function BriefItem({ label, value }: { label: string; value: string }) {
  return <div className="border-b border-line-soft px-4 py-4 first:pl-0 sm:odd:pl-0"><p className="text-xs text-faint">{label}</p><p className="mt-1 text-sm font-medium text-body">{value}</p></div>
}

function capitalize(value: string) { return value.charAt(0).toUpperCase() + value.slice(1) }
