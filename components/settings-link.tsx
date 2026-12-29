import Link from 'next/link'
import { Settings } from 'lucide-react'
import { iconButtonClass, type HeaderTone } from '@/components/icon-button'

export function SettingsLink({ tone, className = '' }: { tone: HeaderTone; className?: string }) {
  return (
    <Link href="/settings" aria-label="Settings" title="Settings" className={`${iconButtonClass(tone)} ${className}`}>
      <Settings className="h-5 w-5" />
    </Link>
  )
}
