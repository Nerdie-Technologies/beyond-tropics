'use client'

import { type ComponentProps, type ReactElement, type ReactNode, cloneElement, Children } from 'react'
import { useGlassSurface, type GlassSurface, DEFAULT_SURFACE } from './glass-surface'

export type GlassMaterial = 'clear' | 'tinted'
export type GlassButtonSize = 'sm' | 'md' | 'lg'

export type GlassButtonProps = {
  children?: ReactNode
  material?: GlassMaterial
  surface?: GlassSurface
  size?: GlassButtonSize
  icon?: ReactNode
  iconPosition?: 'start' | 'end'
  tint?: number
  pull?: boolean
  asChild?: boolean
  className?: string
} & Omit<ComponentProps<'button'>, 'children' | 'className'>

const sizes: Record<GlassButtonSize, string> = {
  sm: 'h-8 gap-1.5 px-3 text-xs [&_svg]:size-3.5',
  md: 'h-10 gap-2 px-4 text-sm [&_svg]:size-4',
  lg: 'h-12 gap-2 px-5 text-base [&_svg]:size-5',
}

const fallbackClear =
  'border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white'

export function GlassButton({
  children,
  material = 'clear',
  surface,
  size = 'md',
  icon,
  iconPosition = 'end',
  tint,
  pull = true,
  asChild = false,
  className = '',
  type = 'button',
  ...rest
}: GlassButtonProps) {
  const glass = useGlassSurface(surface, DEFAULT_SURFACE)
  const own = asChild ? `${(Children.only(children) as ReactElement<{ className?: string }>).props.className ?? ''} ${className}` : className
  const corners = /(^|\s)!?rounded-/.test(own) ? '' : 'rounded-full'
  const classes = `inline-flex shrink-0 cursor-pointer items-center justify-center ${corners} font-semibold whitespace-nowrap select-none outline-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 [&_svg]:shrink-0 ${sizes[size]} ${
    material === 'clear' ? fallbackClear : ''
  }`

  const content = (label: ReactNode) => (
    <>
      {icon && iconPosition === 'start' && <span className="mr-1.5">{icon}</span>}
      <span>{label}</span>
      {icon && iconPosition === 'end' && <span className="ml-1.5">{icon}</span>}
    </>
  )

  if (asChild) {
    const child = Children.only(children) as ReactElement<{ className?: string; children?: ReactNode }>
    return cloneElement(
      child,
      {
        ...rest,
        'data-glass-host': '',
        className: `${classes} ${child.props.className ?? ''}`,
      } as Record<string, unknown>,
      content(child.props.children),
    )
  }

  return (
    <button data-glass-host="" type={type} className={`${classes} ${className}`} {...rest}>
      {content(children)}
    </button>
  )
}

export default GlassButton
