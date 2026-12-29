'use client'

import { AppHeader } from '@/components/app-header'
import Link from 'next/link'
import { useActionState } from 'react'
import { ArrowRight, Compass, MapPin, Pencil, Users } from 'lucide-react'
import { PackageCard } from '@/components/package-card'
import { PackageCarousel } from '@/components/package-carousel'
import type { PackageListing } from '@/lib/supabase/queries'
import { ProfilePhotoManager } from '@/components/profile-photo-manager'
import { GuideList, type GuideSummary } from './guide-list'
import { updateExplorerProfile, type ExplorerActionState } from './actions'

const initialState: ExplorerActionState = {}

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
    <div className="min-h-screen bg-canvas text-body">
      <AppHeader role="explorer" links={[{ href: '/packages', label: 'Explore tours' }, { href: '#guides', label: 'Recommend a guide' }, { href: '/messages', label: 'Messages' }, { href: '/dashboard/explorer/profile', label: 'Profile' }]} />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-11">
        <section className="flex flex-col gap-5 border-b border-line pb-7 sm:flex-row sm:items-center">
          <ProfilePhotoManager name={profile.name} avatarUrl={profile.avatarUrl} avatarPath={profile.avatarPath} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase text-clay">Guest profile</p>
            <h1 className="mt-1 text-3xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{profile.name}</h1>
            <p className="mt-2 text-sm text-soft">{profile.country} · {capitalize(profile.travelStyle)} traveler</p>
          </div>
          <Link href="/packages" className="inline-flex h-10 items-center gap-2 bg-coral-fill px-4 text-sm font-medium text-white hover:bg-coral-hover rounded-full press">Find a tour <Compass className="h-4 w-4" /></Link>
        </section>

        <section className="grid gap-8 py-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
          <div>
            <p className="text-xs font-semibold uppercase text-quiet">Your travel brief</p>
            <h2 className="mt-1 text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>What you&apos;re looking for</h2>
            <p className="mt-4 flex items-start gap-2 text-lg font-medium leading-7 text-ink">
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
          <ProfileEditor profile={profile} />
        </section>

        <GuideList guides={guides} />

        <section className="border-t border-line pt-7">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-xs font-semibold uppercase text-clay">Picked for your next trip</p><h2 className="mt-1 text-2xl font-semibold text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>Tour ideas</h2></div>
            <Link href="/packages" className="text-sm font-medium text-leaf hover:underline">Browse all tours</Link>
          </div>
          <PackageCarousel
            title="Tour ideas"
            subtitle={packages.length > 0 ? `${packages.length} tours match your brief` : undefined}
            showAllLink="/packages"
            emptyState={
              <div className="px-5 py-8 text-center">
                <p className="rounded-lg border border-dashed border-line p-8 text-center text-sm text-quiet inline-block">
                  Tours will appear here as local guides publish packages.
                </p>
              </div>
            }
          >
            {packages.map((pkg) => <PackageCard key={pkg.id} pkg={pkg} />)}
          </PackageCarousel>
        </section>

        <section className="mt-10 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm text-soft"><Users className="h-4 w-4 text-clay" /> Your details stay private and are shared with guides only when you request a booking.</div>
          <Link href="/packages" className="inline-flex items-center gap-1 text-sm font-medium text-leaf">Explore destinations <ArrowRight className="h-4 w-4" /></Link>
        </section>
      </main>
    </div>
  )
}

function ProfileEditor({ profile }: { profile: ExplorerProfile }) {
  const [state, formAction, isPending] = useActionState(updateExplorerProfile, initialState)
  return (
    <details className="group glass-panel self-start">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 [&::-webkit-details-marker]:hidden">
        <span><span className="block text-xs font-semibold uppercase text-clay">Your details</span><span className="mt-1 block font-medium text-ink">Profile and trip preferences</span></span>
        <Pencil className="h-4 w-4 text-quiet" />
      </summary>
      <form action={formAction} className="grid gap-3 border-t border-line-soft px-4 py-4 sm:grid-cols-2">
        <Field label="Name" name="fullName" required defaultValue={profile.name} />
        <Field label="Phone" name="phone" required defaultValue={profile.phone} />
        <Field label="Country" name="country" required defaultValue={profile.country} />
        <Field label="Age" name="age" type="number" required defaultValue={profile.age} />
        <label className="space-y-1 text-xs font-medium text-soft">Travel style<select name="travelStyle" defaultValue={profile.travelStyle} className={inputClass}><option value="solo">Solo</option><option value="group">Group</option><option value="family">Family</option><option value="couple">Couple</option></select></label>
        <Field label="Planned visit date" name="plannedVisitDate" type="date" required defaultValue={profile.visitDate} />
        <Field label="Destinations (comma-separated)" name="searchDestinations" defaultValue={profile.destinations} placeholder="Penang, Langkawi" />
        <label className="space-y-1 text-xs font-medium text-soft">Travelling as<select name="groupType" defaultValue={profile.groupType} className={inputClass}><option value="individual">Individual</option><option value="group">Group</option></select></label>
        <Field label="Number of guests" name="numPax" type="number" min="1" max="100" required defaultValue={profile.numPax} />
        <Field label="Group age range" name="groupAgeRange" defaultValue={profile.ageRange} />
        <Field label="Dietary needs" name="dietaryRequirements" defaultValue={profile.dietary} />
        <Field label="Budget per guest (RM)" name="budgetPerPerson" type="number" min="0" defaultValue={profile.budget ?? ''} />
        <label className="space-y-1 text-xs font-medium text-soft sm:col-span-2">Accessibility or other requirements<textarea name="specialRequirements" rows={3} defaultValue={profile.specialRequirements} className={inputClass} /></label>
        {state.error && <p role="alert" className="text-sm text-danger sm:col-span-2">{state.error}</p>}
        {state.success && <p role="status" className="text-sm text-leaf sm:col-span-2">{state.success}</p>}
        {state.fieldErrors && Object.values(state.fieldErrors).flat().map((error) => <p role="alert" key={error} className="text-sm text-danger sm:col-span-2">{error}</p>)}
        <button type="submit" disabled={isPending} className="h-10 justify-self-start bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover disabled:opacity-50 sm:col-span-2 rounded-full press">{isPending ? 'Saving…' : 'Save preferences'}</button>
      </form>
    </details>
  )
}

function Field({ label, name, defaultValue, type = 'text', required, min, max, placeholder }: { label: string; name: string; defaultValue: string | number; type?: string; required?: boolean; min?: string; max?: string; placeholder?: string }) {
  return <label className="space-y-1 text-xs font-medium text-soft">{label}<input name={name} type={type} required={required} min={min} max={max} defaultValue={defaultValue} placeholder={placeholder} className={inputClass} /></label>
}

function BriefItem({ label, value }: { label: string; value: string }) {
  return <div className="border-b border-line-soft px-3 py-3 first:pl-0 sm:odd:pl-0"><p className="text-xs text-faint">{label}</p><p className="mt-1 text-sm font-medium text-body">{value}</p></div>
}

function capitalize(value: string) { return value.charAt(0).toUpperCase() + value.slice(1) }

const inputClass = 'w-full border border-line bg-surface px-3 py-2 text-sm text-ink placeholder:text-faint focus:border-leaf focus:outline-none focus:ring-2 focus:ring-leaf/15 rounded-xl'
