import { Fragment, type ReactNode } from 'react'
import { contentMediaUrl, MEDIA_PATH, wikiMediaUrl } from '@/lib/content/media'
import { slugify } from '@/lib/content/kinds'

/*
 * A small Markdown subset for posts, drawn as React elements so nothing a
 * writer types is ever treated as HTML.
 *
 *   ## Heading      ### Smaller heading      > Quote      ---
 *   - Bullet        1. Numbered               ![Caption](picture)
 *   **bold**        *italic*                  [link text](https://…)
 */

type Block =
  | { type: 'heading'; level: 2 | 3; text: string }
  | { type: 'paragraph'; lines: string[] }
  | { type: 'quote'; lines: string[] }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'image'; alt: string; src: string }
  | { type: 'rule' }

const IMAGE_LINE = /^!\[([^\]]*)\]\(([^)\s]+)\)\s*$/

function parseBlocks(text: string): Block[] {
  const blocks: Block[] = []
  let current: Block | null = null
  const close = () => { if (current) blocks.push(current); current = null }

  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const line = raw.trimEnd()
    if (!line.trim()) { close(); continue }
    const heading = /^(#{1,3})\s+(.+)$/.exec(line)
    const image = IMAGE_LINE.exec(line.trim())
    const bullet = /^\s*[-*]\s+(.+)$/.exec(line)
    const numbered = /^\s*\d+[.)]\s+(.+)$/.exec(line)
    const quote = /^>\s?(.*)$/.exec(line)

    if (heading) { close(); blocks.push({ type: 'heading', level: heading[1].length === 3 ? 3 : 2, text: heading[2].trim() }) }
    else if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) { close(); blocks.push({ type: 'rule' }) }
    else if (image) { close(); blocks.push({ type: 'image', alt: image[1].trim(), src: image[2] }) }
    else if (bullet || numbered) {
      const ordered = Boolean(numbered)
      const item = (numbered ?? bullet)![1]
      if (current?.type === 'list' && current.ordered === ordered) current.items.push(item)
      else { close(); current = { type: 'list', ordered, items: [item] } }
    } else if (quote) {
      if (current?.type === 'quote') current.lines.push(quote[1])
      else { close(); current = { type: 'quote', lines: [quote[1]] } }
    } else if (current?.type === 'paragraph') current.lines.push(line.trim())
    else { close(); current = { type: 'paragraph', lines: [line.trim()] } }
  }
  close()
  return blocks
}

function safeHref(href: string) {
  if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href) || /^#[\w-]*$/.test(href)) return href
  if (/^\/(?!\/)/.test(href)) return href
  return null
}

/** Where stored pictures live: the public content bucket, or the private wiki bucket. */
export type MediaStore = 'content' | 'wiki'

function imageSource(src: string, media: MediaStore) {
  if (MEDIA_PATH.test(src)) return media === 'wiki' ? wikiMediaUrl(src) : contentMediaUrl(src)
  if (/^https:\/\//i.test(src)) return src
  return null
}

const INLINE = /\*\*(.+?)\*\*|\*(\S(?:.*?\S)?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g

function inline(text: string, key = 'i'): ReactNode[] {
  const nodes: ReactNode[] = []
  let last = 0
  let index = 0
  for (const match of text.matchAll(INLINE)) {
    const start = match.index ?? 0
    if (start > last) nodes.push(text.slice(last, start))
    const id = `${key}-${index++}`
    if (match[1] !== undefined) nodes.push(<strong key={id} className="font-semibold text-ink">{inline(match[1], id)}</strong>)
    else if (match[2] !== undefined) nodes.push(<em key={id}>{inline(match[2], id)}</em>)
    else {
      const href = safeHref(match[4])
      const label = inline(match[3], id)
      if (!href) nodes.push(<Fragment key={id}>{label}</Fragment>)
      else if (href.startsWith('/') || href.startsWith('#')) nodes.push(<a key={id} href={href} className="font-medium text-leaf underline underline-offset-2 hover:text-leaf-hover">{label}</a>)
      else nodes.push(<a key={id} href={href} target="_blank" rel="noopener noreferrer" className="font-medium text-leaf underline underline-offset-2 hover:text-leaf-hover">{label}</a>)
    }
    last = start + match[0].length
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

/** Draws a post's text. */
export function Markdown({ text, className = '', media = 'content' }: { text: string; className?: string; media?: MediaStore }) {
  const blocks = parseBlocks(text)
  return (
    <div className={`space-y-5 break-words text-base leading-7 text-body ${className}`}>
      {blocks.map((block, index) => {
        const key = `b${index}`
        switch (block.type) {
          case 'heading':
            return block.level === 2
              ? <h2 key={key} id={slugify(block.text) || undefined} className="pt-3 text-2xl font-semibold leading-tight text-ink" style={{ fontFamily: 'var(--font-fraunces)' }}>{inline(block.text, key)}</h2>
              : <h3 key={key} id={slugify(block.text) || undefined} className="pt-2 text-lg font-semibold text-ink">{inline(block.text, key)}</h3>
          case 'paragraph':
            return <p key={key}>{block.lines.map((line, lineIndex) => <Fragment key={lineIndex}>{lineIndex > 0 && <br />}{inline(line, `${key}-${lineIndex}`)}</Fragment>)}</p>
          case 'quote':
            return <blockquote key={key} className="border-l-4 border-clay/60 pl-4 italic text-soft">{block.lines.map((line, lineIndex) => <Fragment key={lineIndex}>{lineIndex > 0 && <br />}{inline(line, `${key}-${lineIndex}`)}</Fragment>)}</blockquote>
          case 'list': {
            const Tag = block.ordered ? 'ol' : 'ul'
            return <Tag key={key} className={`space-y-1.5 pl-6 ${block.ordered ? 'list-decimal' : 'list-disc'}`}>{block.items.map((item, itemIndex) => <li key={itemIndex}>{inline(item, `${key}-${itemIndex}`)}</li>)}</Tag>
          }
          case 'image': {
            const src = imageSource(block.src, media)
            if (!src) return null
            return (
              <figure key={key}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={src} alt={block.alt} loading="lazy" decoding="async" className="w-full rounded-2xl bg-inset object-cover" />
                {block.alt && <figcaption className="mt-2 text-center text-sm text-quiet">{block.alt}</figcaption>}
              </figure>
            )
          }
          case 'rule':
            return <hr key={key} className="border-line" />
        }
      })}
    </div>
  )
}

/** The words of a post without its markup, for summaries and reading time. */
export function plainText(text: string) {
  return text
    .replace(/^!\[[^\]]*\]\([^)]*\)\s*$/gm, '')
    .replace(/^\s*(-{3,}|\*{3,})\s*$/gm, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^\s*(#{1,3}|>|[-*]|\d+[.)])\s+/gm, '')
    .replace(/\*\*|\*/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export const readingMinutes = (text: string) => Math.max(1, Math.round(plainText(text).split(' ').filter(Boolean).length / 200))
