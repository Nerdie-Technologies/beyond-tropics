'use client'

import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import React, { Children, useCallback, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'

type PackageCarouselProps = {
  children: ReactNode
  title?: string
  subtitle?: string
  showAllLink?: string
}

export function PackageCarousel({ children, title, subtitle, showAllLink }: PackageCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [atStart, setAtStart] = useState(true)
  const [atEnd, setAtEnd] = useState(true)

  const scrollBy = useCallback((delta: number) => {
    const el = scrollRef.current
    if (!el) return
    el.scrollBy({ left: delta, behavior: 'smooth' })
    setTimeout(() => {
      const el2 = scrollRef.current
      if (!el2) return
      setAtStart(el2.scrollLeft <= 0)
      setAtEnd(el2.scrollLeft >= el2.scrollWidth - el2.clientWidth - 10)
    }, 300)
  }, [])

  const handleScroll = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    setAtStart(el.scrollLeft <= 0)
    setAtEnd(el.scrollLeft >= el.scrollWidth - el.clientWidth - 10)
  }, [])

  const snapped = Children.map(children, (child) => {
    if (!React.isValidElement(child)) return child
    return React.cloneElement(child as ReactElement<{ className?: string }>, {
      className: `snap-start shrink-0 w-[calc(100%-2rem)] xl:w-[calc(25%-1rem)] ${(child as ReactElement<{ className?: string }>).props.className ?? ''}`
    })
  })

  return (
    <section className="border border-[#CFCFC4] bg-white/40 backdrop-blur-sm">
      {title && (
        <div className="px-5 py-4 border-b border-[#E1E0D9]/50 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-[#A25D49]">{title}</p>
            {subtitle && <p className="mt-1 text-xs text-[#737B72]">{subtitle}</p>}
          </div>
          {showAllLink && (
            <Link href={showAllLink} className="text-sm font-medium text-[#2E7D5B] hover:underline">
              See all
            </Link>
          )}
        </div>
      )}
      <div className="px-4 py-4 overflow-x-auto scrollbar-hide snap-x sm:px-5" onScroll={handleScroll}>
        <div ref={scrollRef} className="flex gap-4 min-w-[calc(100%-2rem)] sm:min-w-[calc(100%-3rem)] snap-mandatory">
          {snapped}
        </div>
      </div>
      <div className="flex items-center justify-between px-4 py-2 sm:px-5 bg-[#F2F1EB]/40 backdrop-blur-sm">
        <button
          onClick={() => scrollBy(-320)}
          disabled={atStart}
          className={`p-2 rounded-md text-sm font-medium transition-colors ${
            atStart ? 'text-[#A7AAA3] bg-[#F2F1EB] cursor-not-allowed' : 'text-[#163A2E] bg-white border border-[#CFD4CC] hover:bg-[#163A2E] hover:text-white'
          }`}
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          onClick={() => scrollBy(320)}
          disabled={atEnd}
          className={`p-2 rounded-md text-sm font-medium transition-colors ${
            atEnd ? 'text-[#A7AAA3] bg-[#F2F1EB] cursor-not-allowed' : 'text-[#163A2E] bg-white border border-[#CFD4CC] hover:bg-[#163A2E] hover:text-white'
          }`}
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </section>
  )
}
