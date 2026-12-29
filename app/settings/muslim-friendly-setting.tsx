'use client'

import { useState } from 'react'
import { useRun } from '@/components/use-run'
import { saveMuslimFriendly } from './actions'

export function MuslimFriendlySetting({ initial }: { initial: boolean }) {
  const { run, error, pending } = useRun()
  const [on, setOn] = useState(initial)
  function toggle() {
    const next = !on
    setOn(next)
    run(async () => {
      const result = await saveMuslimFriendly(next)
      if (result.error) setOn(!next)
      return result
    })
  }
  return (
    <>
      <button type="button" role="switch" aria-checked={on} disabled={pending} onClick={toggle} className="flex w-full items-center justify-between gap-4 text-left">
        <span><span className="block text-sm font-medium text-ink">Muslim-friendly trips</span><span className="mt-1 block text-sm text-quiet">Adds prayer times and halal shortcuts to your trips. The host and guide of a trip you are on will see that you want this.</span></span>
        <span aria-hidden="true" className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 ${on ? 'justify-end bg-leaf-fill' : 'justify-start bg-line'}`}><span className="h-5 w-5 rounded-full bg-white" /></span>
      </button>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </>
  )
}
