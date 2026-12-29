'use client'

import { useState, useTransition } from 'react'

/** Runs a server action that reports problems as `{ error }`. */
export function useRun() {
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()
  function run(action: () => Promise<{ error?: string }>, onDone?: () => void) {
    setError('')
    startTransition(async () => {
      const result = await action()
      if (result?.error) setError(result.error)
      else onDone?.()
    })
  }
  return { run, error, setError, pending }
}
