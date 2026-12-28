'use client'

import { useRef, useState } from 'react'
import { Camera, LoaderCircle, Trash2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

const MAX_FILE_SIZE = 5 * 1024 * 1024
const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
}

export function ProfilePhotoManager({
  name,
  avatarUrl,
  avatarPath,
  onChange,
}: {
  name: string
  avatarUrl: string | null
  avatarPath: string | null
  onChange?: (url: string | null, path: string | null) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [photo, setPhoto] = useState({ url: avatarUrl, path: avatarPath })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function uploadPhoto(file: File | undefined) {
    if (!file) return
    setError('')
    setSuccess('')
    const extension = MIME_EXTENSIONS[file.type]
    if (!extension) {
      setError('Choose a JPG, PNG, or WebP image.')
      return
    }
    if (file.size > MAX_FILE_SIZE) {
      setError('Profile photos must be 5 MB or smaller.')
      return
    }

    setBusy(true)
    const supabase = createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      setError('Sign in again before changing your profile photo.')
      setBusy(false)
      return
    }

    const newPath = `${user.id}/${crypto.randomUUID()}.${extension}`
    const { error: uploadError } = await supabase.storage
      .from('profile-photos')
      .upload(newPath, file, { cacheControl: '3600', contentType: file.type, upsert: false })

    if (uploadError) {
      setError(uploadError.message)
      setBusy(false)
      return
    }

    const publicUrl = supabase.storage.from('profile-photos').getPublicUrl(newPath).data.publicUrl
    const { error: profileError } = await supabase
      .from('profiles')
      .update({ avatar_url: publicUrl, avatar_path: newPath })
      .eq('id', user.id)

    if (profileError) {
      await supabase.storage.from('profile-photos').remove([newPath])
      setError(profileError.message)
      setBusy(false)
      return
    }

    if (photo.path) await supabase.storage.from('profile-photos').remove([photo.path])
    setPhoto({ url: publicUrl, path: newPath })
    onChange?.(publicUrl, newPath)
    setSuccess('Profile photo updated.')
    setBusy(false)
  }

  async function removePhoto() {
    setBusy(true)
    setError('')
    setSuccess('')
    const supabase = createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      setError('Sign in again before changing your profile photo.')
      setBusy(false)
      return
    }

    const { error: profileError } = await supabase
      .from('profiles')
      .update({ avatar_url: null, avatar_path: null })
      .eq('id', user.id)
    if (profileError) {
      setError(profileError.message)
      setBusy(false)
      return
    }

    if (photo.path) await supabase.storage.from('profile-photos').remove([photo.path])
    setPhoto({ url: null, path: null })
    onChange?.(null, null)
    setSuccess('Profile photo removed.')
    setBusy(false)
  }

  return (
    <div className="flex items-center gap-4">
      <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-[#DCE5DD] text-lg font-semibold text-[#2E6144]">
        {photo.url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo.url} alt={`${name} profile`} className="h-full w-full object-cover" />
        ) : name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'U'}
      </div>
      <div className="min-w-0">
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event) => void uploadPhoto(event.target.files?.[0])} />
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className="inline-flex h-9 items-center gap-1.5 border border-[#CBD3CB] bg-white px-3 text-xs font-medium text-[#36513F] hover:bg-[#F1F4F1] disabled:opacity-50">
            {busy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
            {photo.url ? 'Change photo' : 'Add photo'}
          </button>
          {photo.url && <button type="button" disabled={busy} onClick={() => void removePhoto()} className="inline-flex h-9 items-center gap-1.5 border border-[#D8BDB5] px-3 text-xs font-medium text-[#A34738] hover:bg-[#FBF0EC] disabled:opacity-50"><Trash2 className="h-3.5 w-3.5" />Remove</button>}
        </div>
        <p className="mt-1.5 text-xs text-[#81867E]">JPG, PNG, or WebP · max 5 MB</p>
        {error && <p role="alert" className="mt-1 text-xs text-[#A34738]">{error}</p>}
        {success && <p role="status" className="mt-1 text-xs text-[#2E7D5B]">{success}</p>}
      </div>
    </div>
  )
}
