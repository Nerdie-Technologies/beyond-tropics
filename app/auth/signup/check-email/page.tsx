import { AuthShell } from '@/components/auth-shell'

export default function CheckEmailPage() {
  return (
    <AuthShell
      title="Check your email"
      detail="We sent you a confirmation link. Open it on this device to go straight to your profile. It can take a minute to arrive."
    />
  )
}
