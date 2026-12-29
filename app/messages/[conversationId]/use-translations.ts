'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { canTranslate, CHAT_LANGUAGES, NeedsTap, translateText } from '@/lib/chat-translate'

const KEY = 'bt-chat-language'
const noop = () => () => {}

/** Translations of the messages other people wrote, by message id. */
export function useTranslations(messages: { id: string; body: string; own: boolean }[]) {
  const supported = useSyncExternalStore(noop, canTranslate, () => null)
  const saved = useSyncExternalStore(noop, () => localStorage.getItem(KEY) ?? '', () => '')
  const [chosen, setChosen] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [results, setResults] = useState<Record<string, string | null>>({})
  const [status, setStatus] = useState('')
  const [needsTap, setNeedsTap] = useState(false)
  const candidate = chosen ?? saved
  const language = CHAT_LANGUAGES.some(([code]) => code === candidate) ? candidate : ''
  const pending = JSON.stringify(messages.filter((message) => !message.own).map(({ id, body }) => [id, body]))

  useEffect(() => {
    if (!supported || !language) return
    let stopped = false
    void (async () => {
      let failed = false
      for (const [id, body] of (JSON.parse(pending) as [string, string][]).reverse()) {
        if (stopped) return
        try {
          const text = await translateText(body, language, (percent) => { if (!stopped) setStatus(percent < 100 ? `Getting the language ready… ${percent}%` : '') })
          if (stopped) return
          setResults((current) => ({ ...current, [`${language}:${id}`]: text }))
        } catch (error) {
          if (stopped) return
          if (error instanceof NeedsTap) {
            setStatus('')
            return setNeedsTap(true)
          }
          failed = true
        }
      }
      if (!stopped) setStatus(failed ? 'Some messages could not be translated.' : '')
    })()
    return () => { stopped = true }
  }, [supported, language, pending, attempt])

  function choose(next: string) {
    localStorage.setItem(KEY, next)
    setNeedsTap(false)
    setStatus('')
    setChosen(next)
  }

  return {
    supported,
    language,
    choose,
    status,
    needsTap,
    retry: () => { setNeedsTap(false); setAttempt((count) => count + 1) },
    translationOf: (id: string) => (language ? results[`${language}:${id}`] : null) ?? null,
  }
}
