'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import { submitExplorerOnboarding, type OnboardingActionState } from '@/app/onboarding/actions'

const initialState: OnboardingActionState = {}

const TRAVEL_STYLES = [
  { value: 'solo', label: 'Solo' },
  { value: 'group', label: 'Group' },
  { value: 'family', label: 'Family' },
  { value: 'couple', label: 'Couple' },
] as const

export function ExplorerForm({ email }: { email: string }) {
  const [state, formAction, isPending] = useActionState(submitExplorerOnboarding, initialState)

  return (
    <Card>
      <CardContent className="pt-6">
        <form action={formAction} className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" value={email} disabled readOnly />
            </div>

            <div className="space-y-2">
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" name="fullName" required />
              <FieldError messages={state.fieldErrors?.fullName} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Phone number</Label>
              <Input id="phone" name="phone" type="tel" placeholder="+60 12-345 6789" required />
              <FieldError messages={state.fieldErrors?.phone} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="age">Age</Label>
              <Input id="age" name="age" type="number" min={0} max={120} required />
              <FieldError messages={state.fieldErrors?.age} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="country">Country</Label>
              <Input id="country" name="country" placeholder="e.g. Malaysia" required />
              <FieldError messages={state.fieldErrors?.country} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="plannedVisitDate">Planned visit date</Label>
              <Input id="plannedVisitDate" name="plannedVisitDate" type="date" required />
              <FieldError messages={state.fieldErrors?.plannedVisitDate} />
            </div>
          </div>

          <fieldset className="space-y-4">
            <legend className="text-sm font-medium">Travel style</legend>
            <RadioGroup name="travelStyle" className="flex flex-wrap gap-6" required>
              {TRAVEL_STYLES.map((style) => (
                <label key={style.value} className="flex items-center gap-2 text-sm font-normal">
                  <RadioGroupItem value={style.value} /> {style.label}
                </label>
              ))}
            </RadioGroup>
            <FieldError messages={state.fieldErrors?.travelStyle} />
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="searchDestinations">Where are you hoping to go?</Label>
              <Input id="searchDestinations" name="searchDestinations" placeholder="Penang, Langkawi" />
              <p className="text-xs text-muted-foreground">Separate destinations with commas.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="groupType">Travelling as</Label>
              <select id="groupType" name="groupType" defaultValue="individual" className="h-10 w-full rounded-md border border-input bg-background px-4 text-sm">
                <option value="individual">Individual</option>
                <option value="group">Group</option>
              </select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="numPax">Number of guests</Label>
              <Input id="numPax" name="numPax" type="number" min={1} max={100} defaultValue={1} required />
            </div>

            <div className="space-y-2">
              <Label htmlFor="groupAgeRange">Group age range</Label>
              <Input id="groupAgeRange" name="groupAgeRange" placeholder="Adults, children, mixed…" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="budgetPerPerson">Budget per person (RM)</Label>
              <Input id="budgetPerPerson" name="budgetPerPerson" type="number" min={0} step="1" placeholder="Optional" />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="dietaryRequirements">Dietary requirements</Label>
              <Input id="dietaryRequirements" name="dietaryRequirements" placeholder="Halal, vegetarian, allergies…" />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="specialRequirements">Accessibility or other needs</Label>
              <Textarea id="specialRequirements" name="specialRequirements" rows={3} placeholder="Anything guides should know before recommending a tour" />
            </div>
          </div>

          {state.error && <p className="text-sm text-destructive">{state.error}</p>}

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? 'Saving…' : 'Start exploring'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null
  return <p className="text-sm text-destructive">{messages[0]}</p>
}
