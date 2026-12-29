'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ScanLine } from 'lucide-react'
import { inputClass, labelClass, outlineClass, primaryClass } from '@/components/form-classes'

/** The badge's code, from its address or typed by hand. Anything else is ignored. */
function readCode(text: string) {
  return text.trim().match(/(?:^|\/verify\/)([0-9a-f]{32})\/?$/i)?.[1].toLowerCase() ?? null
}

export function BadgeScanner() {
  const router = useRouter()
  const videoRef = useRef<HTMLVideoElement>(null)
  const [scanning, setScanning] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!scanning) return
    let stopped = false
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setTimeout> | undefined

    async function start() {
      try {
        const [camera, { default: jsQR }] = await Promise.all([
          navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }),
          import('jsqr'),
        ])
        stream = camera
        const video = videoRef.current
        if (stopped || !video) return stop()
        video.srcObject = camera
        await video.play()
        const canvas = document.createElement('canvas')
        const context = canvas.getContext('2d', { willReadFrequently: true })
        const look = () => {
          if (stopped || !context) return
          if (video.videoWidth) {
            const scale = Math.min(1, 640 / video.videoWidth)
            canvas.width = Math.round(video.videoWidth * scale)
            canvas.height = Math.round(video.videoHeight * scale)
            context.drawImage(video, 0, 0, canvas.width, canvas.height)
            const image = context.getImageData(0, 0, canvas.width, canvas.height)
            const found = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })
            const code = found && readCode(found.data)
            if (code) {
              setScanning(false)
              router.push(`/verify/${code}`)
              return
            }
            if (found) setMessage('That is not a Beyond Tropics guide badge.')
          }
          timer = setTimeout(look, 200)
        }
        look()
      } catch (error) {
        if (stopped) return
        setMessage(error instanceof DOMException && error.name === 'NotAllowedError'
          ? 'Camera access is off. Allow it in your browser, or scan with your phone’s camera app instead.'
          : 'The camera could not be opened. Scan with your phone’s camera app, or type the code.')
        setScanning(false)
      }
    }
    function stop() {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
    }
    void start()
    return stop
  }, [scanning, router])

  // Leaving the page hides it without unmounting, so turn the camera off.
  useEffect(() => () => setScanning(false), [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const code = readCode(String(new FormData(event.currentTarget).get('code')).replace(/\s/g, ''))
    if (code) router.push(`/verify/${code}`)
    else setMessage('Enter the full code printed under the badge.')
  }

  return (
    <div className="glass-panel p-4 sm:p-6">
      {scanning
        ? <video ref={videoRef} muted playsInline aria-label="Camera view" className="aspect-square w-full rounded-2xl bg-forest object-cover" />
        : <div className="grid aspect-square w-full place-items-center rounded-2xl bg-forest text-cream"><button type="button" onClick={() => { setMessage(''); setScanning(true) }} className="press inline-flex h-12 items-center gap-2 rounded-full bg-coral-fill px-6 font-medium text-white hover:bg-coral-hover"><ScanLine className="h-5 w-5" /> Scan a badge</button></div>}
      {scanning && <button type="button" onClick={() => setScanning(false)} className={`${outlineClass} mt-4 w-full`}>Stop camera</button>}
      <p aria-live="polite" className="mt-4 text-sm text-danger">{message}</p>
      <details className="mt-4 border-t border-line-soft pt-4">
        <summary className="cursor-pointer text-sm font-medium text-leaf">Type the code instead</summary>
        <form onSubmit={submit} className="mt-4 space-y-4">
          <label className={labelClass}><span>Badge code</span><input name="code" required autoComplete="off" autoCapitalize="none" className={inputClass} /></label>
          <button type="submit" className={primaryClass}>Check</button>
        </form>
      </details>
    </div>
  )
}
