'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { MapPin, Search } from 'lucide-react'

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
    }, 250)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [isEligible, normalizedQuery])

  const showResults = focused && isEligible

  return (
    <form action="/packages" role="search" className="relative mt-8 flex max-w-xl flex-col gap-2 rounded-lg border border-[#F2ECD8]/15 bg-[#F2ECD8]/5 p-2 sm:flex-row">
      <div className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#486153]" />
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
          className="w-full rounded-md border-0 bg-[#F2ECD8] py-2.5 pl-10 pr-4 text-[#1C2420] placeholder:text-[#1C2420]/50 focus:outline-none focus:ring-2 focus:ring-[#F0624A]"
        />
        {showResults && (
          <div id="package-search-results" role="listbox" className="absolute left-0 right-0 top-[calc(100%+8px)] z-30 overflow-hidden border border-[#D5D2C7] bg-white text-[#202B25] shadow-xl">
            {loading ? <p className="px-4 py-3 text-sm text-[#68736A]">Searching tours…</p> : results.length ? results.map((item) => (
              <Link
                key={item.id}
                href={`/packages?q=${encodeURIComponent(item.title)}`}
                role="option"
                aria-selected="false"
                onClick={() => setFocused(false)}
                className="flex items-center justify-between gap-3 border-b border-[#ECEAE3] px-4 py-3 last:border-0 hover:bg-[#F2F5F1]"
              >
                <span className="min-w-0"><span className="block truncate text-sm font-medium text-[#234131]">{item.title}</span><span className="mt-1 flex items-center gap-1 text-xs text-[#737A73]"><MapPin className="h-3 w-3" />{item.location}</span></span>
                <span className="shrink-0 text-sm font-medium text-[#A4533F]">RM {Math.round(item.base_price_rmy)}</span>
              </Link>
            )) : <p className="px-4 py-3 text-sm text-[#68736A]">No matching tours yet.</p>}
          </div>
        )}
      </div>
      <button type="submit" className="shrink-0 rounded-md bg-[#F0624A] px-6 py-2.5 font-medium text-white hover:bg-[#d8543e]">Search tours</button>
    </form>
  )
}
