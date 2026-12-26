'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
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

          <fieldset className="space-y-3">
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
