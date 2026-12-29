'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { MapPin, Search } from 'lucide-react'
import { AnimatePresence } from 'motion/react'
import * as m from 'motion/react-m'

type SearchResult = { id: string; title: string; location: string; cover_image_url: string | null; base_price_rmy: number }

export function PackageSearch() {
  const [query, setQuery] = useState('')
  const [searchResult, setSearchResult] = useState<{ query: string; results: SearchResult[] }>({ query: '', results: [] })
  const [focused, setFocused] = useState(false)
  const [loading, setLoading] = useState(false)
  const normalizedQuery = query.trim()
  const isEligible = normalizedQuery.length >= 3
  const results = searchResult.query === normalizedQuery ? searchResult.results : []

  useEffect(() => {
    if (!isEligible) {
      return
    }

    const controller = new AbortController()
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const response = await fetch(`/api/search?q=${encodeURIComponent(normalizedQuery)}`, { signal: controller.signal })
        const body = await response.json() as { results?: SearchResult[] }
        setSearchResult({ query: normalizedQuery, results: body.results ?? [] })
      } catch (error) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) setSearchResult({ query: normalizedQuery, results: [] })
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }, 150)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [isEligible, normalizedQuery])

  const showResults = focused && isEligible

  return (
    <form action="/packages" role="search" className="relative mt-8 flex max-w-xl flex-col gap-2 rounded-[1.75rem] border border-cream/15 bg-sand/5 p-2 sm:flex-row">
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-soft" />
        <input
          name="q"
          type="search"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showResults}
          aria-controls="package-search-results"
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setTimeout(() => setFocused(false), 120)}
          placeholder="Search a destination or activity"
          className="w-full rounded-full border-0 bg-surface py-2.5 pl-10 pr-4 text-body placeholder:text-body/50 focus:outline-none focus:ring-2 focus:ring-coral"
        />
        <AnimatePresence>
        {showResults && (
          <m.div key="results" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.1 } }} id="package-search-results" role="listbox" className="absolute left-0 right-0 top-[calc(100%+8px)] z-30 overflow-hidden glass-panel text-body shadow-xl">
            {loading ? <p className="px-4 py-3 text-sm text-quiet">Searching tours…</p> : results.length ? results.map((item) => (
              <Link
                key={item.id}
                href={`/packages?q=${encodeURIComponent(item.title)}`}
                role="option"
                aria-selected="false"
                onClick={() => setFocused(false)}
                className="flex items-center justify-between gap-3 border-b border-line-soft px-4 py-3 last:border-0 hover:bg-inset"
              >
                <span className="min-w-0"><span className="block truncate text-sm font-medium text-ink">{item.title}</span><span className="mt-1 flex items-center gap-1 text-xs text-quiet"><MapPin className="h-3 w-3" />{item.location}</span></span>
                <span className="shrink-0 text-sm font-medium text-clay">RM {Math.round(item.base_price_rmy)}</span>
              </Link>
            )) : <p className="px-4 py-3 text-sm text-quiet">No matching tours yet.</p>}
          </m.div>
        )}
        </AnimatePresence>
      </div>
      <button type="submit" className="shrink-0 press rounded-full bg-coral-fill px-6 py-2.5 font-medium text-white hover:bg-coral-hover">Search tours</button>
    </form>
  )
}
