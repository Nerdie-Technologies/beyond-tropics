'use client'

import { useActionState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Textarea } from '@/components/ui/textarea'
import { BADGE_LANGUAGES, TARGET_MARKETS } from '@/lib/validations/onboarding'
import { submitTourGuideOnboarding, type OnboardingActionState } from '@/app/onboarding/actions'

const initialState: OnboardingActionState = {}

export function TourGuideForm({ email }: { email: string }) {
  const [state, formAction, isPending] = useActionState(submitTourGuideOnboarding, initialState)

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
              <Label htmlFor="icNumber">IC number</Label>
              <Input id="icNumber" name="icNumber" placeholder="YYMMDD-PB-####" required />
              <p className="text-xs text-muted-foreground">
                Stored encrypted. Used only for license verification.
              </p>
              <FieldError messages={state.fieldErrors?.icNumber} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="age">Age</Label>
              <Input id="age" name="age" type="number" min={18} max={100} required />
              <FieldError messages={state.fieldErrors?.age} />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="tgLicenseNumber">TG license number</Label>
              <Input id="tgLicenseNumber" name="tgLicenseNumber" required />
              <p className="text-xs text-muted-foreground">Must be unique — this is checked on submit.</p>
              <FieldError messages={state.fieldErrors?.tgLicenseNumber} />
            </div>
          </div>

          <fieldset className="space-y-4">
            <legend className="text-sm font-medium">Badge languages</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {BADGE_LANGUAGES.map((lang) => (
                <label key={lang} className="flex items-center gap-2 text-sm font-normal">
                  <Checkbox name="badgeLanguages" value={lang} />
                  {lang}
                </label>
              ))}
            </div>
            <FieldError messages={state.fieldErrors?.badgeLanguages} />
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-medium">Employment type</legend>
            <RadioGroup name="employmentType" className="flex gap-6" required>
              <label className="flex items-center gap-2 text-sm font-normal">
                <RadioGroupItem value="part_time" /> Part-time
              </label>
              <label className="flex items-center gap-2 text-sm font-normal">
                <RadioGroupItem value="full_time" /> Full-time
              </label>
            </RadioGroup>
            <FieldError messages={state.fieldErrors?.employmentType} />
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-medium">Target markets</legend>
            <div className="flex flex-wrap gap-4">
              {TARGET_MARKETS.map((market) => (
                <label key={market} className="flex items-center gap-2 text-sm font-normal">
                  <Checkbox name="targetMarkets" value={market} />
                  {market}
                </label>
              ))}
            </div>
            <FieldError messages={state.fieldErrors?.targetMarkets} />
          </fieldset>

          <div className="space-y-2">
            <Label htmlFor="bio">Bio (optional)</Label>
            <Textarea id="bio" name="bio" rows={4} placeholder="Tell explorers about your experience…" />
            <FieldError messages={state.fieldErrors?.bio} />
          </div>

          {state.error && <p className="text-sm text-destructive">{state.error}</p>}

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? 'Submitting…' : 'Submit for verification'}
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
