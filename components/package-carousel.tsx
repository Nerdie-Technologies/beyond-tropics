'use client'

import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Children, isValidElement, useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

type PackageCarouselProps = {
  /** One child per tour package (a PackageCard, a PackageManagerItem, …). */
  children?: ReactNode
  title?: string
  subtitle?: string
  showAllLink?: string
  /** Shown full width, without the arrows, when there are no packages. */
  emptyState?: ReactNode
  /** What the cards are, for the arrow buttons' labels. */
  itemLabel?: string
}

/**
 * The horizontal tour-package carousel first built for the landing page's
 * "Featured tours". Every place that lists tour packages uses this one
 * component so they all look and behave the same.
 *
 * Each child is wrapped in its own snap slot, so any card component works
 * without having to accept a className. Leave out `title` inside a panel that
 * already has its own heading and frame.
 */
export function PackageCarousel({ children, title, subtitle, showAllLink, emptyState, itemLabel = 'tours' }: PackageCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [atStart, setAtStart] = useState(true)
  const [atEnd, setAtEnd] = useState(true)
  const items = Children.toArray(children)
  const hasItems = items.length > 0

  const updateEdges = useCallback(() => {
    const el = scrollRef.current
    if (!el) return
    setAtStart(el.scrollLeft <= 0)
    setAtEnd(el.scrollLeft >= el.scrollWidth - el.clientWidth - 10)
  }, [])

  // Work out whether the arrows should be enabled as soon as the carousel is
  // laid out, and again whenever its size changes.
  useEffect(() => {
    const el = scrollRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => updateEdges())
    observer.observe(el)
    return () => observer.disconnect()
  }, [updateEdges, hasItems])

  const scrollBy = useCallback((direction: 1 | -1) => {
    const el = scrollRef.current
    if (!el) return
    el.scrollBy({ left: direction * Math.max(280, el.clientWidth * 0.8), behavior: 'smooth' })
  }, [])

  return (
    <section className={`min-w-0 overflow-hidden ${title ? 'glass-panel' : ''}`}>
      {title && (
        <div className="px-5 py-4 border-b border-line-soft/50 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase text-clay">{title}</p>
            {subtitle && <p className="mt-1 text-xs text-quiet">{subtitle}</p>}
          </div>
          {showAllLink && (
            <Link href={showAllLink} className="text-sm font-medium text-leaf hover:underline">
              See all
            </Link>
          )}
        </div>
      )}
      {hasItems ? (
        <>
          <div
            ref={scrollRef}
            tabIndex={0}
            role="group"
            aria-label={title ?? (itemLabel === 'tours' ? 'Tour packages' : itemLabel)}
            onScroll={updateEdges}
            className="px-4 py-4 overflow-x-auto scrollbar-hide snap-x snap-mandatory scroll-px-4 sm:scroll-px-5 sm:px-5"
          >
            <div className="flex gap-4">
              {items.map((item, index) => (
                <div key={isValidElement(item) && item.key !== null ? item.key : index} className="flex snap-start shrink-0 w-[85%] max-w-[20rem] sm:w-72">
                  {item}
                </div>
              ))}
            </div>
          </div>
          <div className="flex items-center justify-between px-4 py-2 sm:px-5">
            <button
              type="button"
              aria-label={`Previous ${itemLabel}`}
              onClick={() => scrollBy(-1)}
              disabled={atStart}
              className={`press p-2 rounded-full text-sm font-medium ${
                atStart ? 'text-faint bg-inset cursor-not-allowed opacity-60' : 'glass-button hover:border-leaf'
              }`}
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label={`Next ${itemLabel}`}
              onClick={() => scrollBy(1)}
              disabled={atEnd}
              className={`press p-2 rounded-full text-sm font-medium ${
                atEnd ? 'text-faint bg-inset cursor-not-allowed opacity-60' : 'glass-button hover:border-leaf'
              }`}
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </>
      ) : (
        emptyState ?? null
      )}
    </section>
  )
}
