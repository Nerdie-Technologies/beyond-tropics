import Link from 'next/link'
import { Lock } from 'lucide-react'
import { outlineClass } from '@/components/form-classes'

/** Shown to signed-in accounts that are not verified tour guides or administrators. */
export function WikiGuidesOnly() {
  return (
    <div className="mt-8 border-y border-dashed border-line py-14 text-center">
      <Lock className="mx-auto h-8 w-8 text-faint" />
      <p className="mt-4 font-medium text-ink">The travel wiki is for tour guides</p>
      <p className="mx-auto mt-1 max-w-md text-sm text-quiet">Verified tour guides share history, culture and directions here for each other. It opens once your guide account is verified.</p>
      <Link href="/support#tour-guides" className={`${outlineClass} mt-6`}>Guide help & verification</Link>
    </div>
  )
}
