'use client'

import { useEffect, useRef, useState } from 'react'
import { MAX_VOICE_MS } from '@/lib/chat'

const PREFERRED_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/ogg']

export type VoiceClip = { blob: Blob; type: string; durationMs: number }

/** Records a voice note with the browser's microphone. Stops by itself after five minutes. */
export function useVoiceRecorder() {
  const [recording, setRecording] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const startedRef = useRef(0)
  const resolveRef = useRef<((clip: VoiceClip | null) => void) | null>(null)
  const cancelledRef = useRef(false)

  useEffect(() => {
    if (!recording) return
    const timer = window.setInterval(() => {
      const ms = Date.now() - startedRef.current
      setElapsed(ms)
      if (ms >= MAX_VOICE_MS) recorderRef.current?.stop()
    }, 250)
    return () => window.clearInterval(timer)
  }, [recording])

  useEffect(() => () => {
    cancelledRef.current = true
    recorderRef.current?.stop()
    streamRef.current?.getTracks().forEach((track) => track.stop())
  }, [])

  const supported = typeof window !== 'undefined' && typeof window.MediaRecorder !== 'undefined' && Boolean(navigator.mediaDevices?.getUserMedia)

  async function start() {
    setError('')
    if (!supported) {
      setError('This browser can’t record voice notes.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = PREFERRED_TYPES.find((type) => MediaRecorder.isTypeSupported(type))
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      const chunks: Blob[] = []
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data) }
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        streamRef.current = null
        setRecording(false)
        const durationMs = Date.now() - startedRef.current
        const type = recorder.mimeType || mimeType || 'audio/webm'
        const clip = cancelledRef.current || !chunks.length ? null : { blob: new Blob(chunks, { type }), type, durationMs }
        resolveRef.current?.(clip)
        resolveRef.current = null
      }
      cancelledRef.current = false
      recorderRef.current = recorder
      startedRef.current = Date.now()
      setElapsed(0)
      recorder.start(1000)
      setRecording(true)
    } catch {
      setError('Allow the microphone for this site to record a voice note.')
    }
  }

  /** Stops recording and hands back the clip, or null if it was cancelled. */
  function stop(): Promise<VoiceClip | null> {
    return new Promise((resolve) => {
      const recorder = recorderRef.current
      if (!recorder || recorder.state === 'inactive') return resolve(null)
      resolveRef.current = resolve
      recorder.stop()
    })
  }

  function cancel() {
    cancelledRef.current = true
    void stop()
  }

  return { supported, recording, elapsed, error, start, stop, cancel }
}
