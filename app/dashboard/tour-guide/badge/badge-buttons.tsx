'use client'

import { Printer, RefreshCw } from 'lucide-react'
import { outlineClass, primaryClass } from '@/components/form-classes'
import { useRun } from '@/components/use-run'
import { renewBadge } from './actions'

export function BadgeButtons() {
  const { run, error, pending } = useRun()
  return (
    <div className="mt-6 flex flex-wrap justify-center gap-3 print:hidden">
      <button type="button" onClick={() => window.print()} className={primaryClass}><Printer className="h-4 w-4" /> Print</button>
      <button type="button" disabled={pending} onClick={() => { if (window.confirm('Make a new code? Badges you have already printed will stop working.')) run(renewBadge) }} className={outlineClass}><RefreshCw className="h-4 w-4" /> New code</button>
      {error && <p role="alert" className="w-full text-center text-sm text-danger">{error}</p>}
    </div>
  )
}
