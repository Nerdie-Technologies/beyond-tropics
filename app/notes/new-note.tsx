'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Link2, LoaderCircle, NotebookPen } from 'lucide-react'
import { inputClass, primaryClass } from '@/components/form-classes'
import { saveNote, type NoteActionResult } from './actions'

/** Starts a note, or saves a link with its preview. */
export function NewNote() {
  const router = useRouter()
  const [kind, setKind] = useState<'note' | 'link'>('note')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [url, setUrl] = useState('')
  const [error, setError] = useState('')
  const [pending, startTransition] = useTransition()

  function submit(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    startTransition(async () => {
      const result = await saveNote(null, { kind, title, body, url: url.trim(), tags: [] }).catch((): NoteActionResult => ({ error: 'The note could not be saved. Try again.' }))
      if (result.error || !result.id) return setError(result.error ?? 'The note could not be saved.')
      setTitle('')
      setBody('')
      setUrl('')
      if (kind === 'note') router.push(`/notes/${result.id}`)
      else router.refresh()
    })
  }

  return (
    <form onSubmit={submit} className="glass-panel mt-6 space-y-3 p-4 sm:p-6">
      <div role="tablist" aria-label="What to add" className="flex gap-2">
        <button type="button" role="tab" aria-selected={kind === 'note'} onClick={() => setKind('note')} className="press inline-flex items-center gap-2 rounded-full border border-line px-4 py-1.5 text-sm text-body aria-selected:border-leaf aria-selected:bg-good aria-selected:text-leaf"><NotebookPen className="h-4 w-4" /> New note</button>
        <button type="button" role="tab" aria-selected={kind === 'link'} onClick={() => setKind('link')} className="press inline-flex items-center gap-2 rounded-full border border-line px-4 py-1.5 text-sm text-body aria-selected:border-leaf aria-selected:bg-good aria-selected:text-leaf"><Link2 className="h-4 w-4" /> Save a link</button>
      </div>
      {kind === 'link' && <label className="block space-y-1 text-xs font-medium text-soft">Link
        <input value={url} onChange={(event) => setUrl(event.target.value)} type="url" required placeholder="https://" className={inputClass} />
      </label>}
      <label className="block space-y-1 text-xs font-medium text-soft">{kind === 'link' ? 'Title (leave empty to use the page’s title)' : 'Title'}
        <input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={120} required={kind === 'note'} placeholder={kind === 'link' ? '' : 'Best breakfast stops near Taiping'} className={inputClass} />
      </label>
      <label className="block space-y-1 text-xs font-medium text-soft">{kind === 'link' ? 'Description (optional)' : 'Note'}
        <textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={20000} rows={kind === 'link' ? 2 : 4} className={inputClass} />
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={primaryClass}>{pending && <LoaderCircle className="h-4 w-4 animate-spin" />} {kind === 'link' ? 'Save link' : 'Save note'}</button>
        {kind === 'link' && <span className="text-xs text-quiet">We read the page’s title, description and picture for the preview.</span>}
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </form>
  )
}
