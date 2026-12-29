import Link from 'next/link'
import { AuthShell } from '@/components/auth-shell'
import { SignupForm } from './signup-form'

export default function SignupPage() {
  return (
    <AuthShell title="Create your account" detail="Join Beyond Tropics as an explorer or a tour guide.">
        <SignupForm />

        <p className="text-center text-sm text-muted-foreground">
          Already have an account?{' '}
          <Link href="/auth/login" className="font-medium text-foreground underline underline-offset-4">
            Log in
          </Link>
        </p>
    </AuthShell>
  )
}
