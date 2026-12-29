import type { ComponentProps } from 'react'
import { Slot } from 'radix-ui'

export type GlassButtonSize = 'sm' | 'md' | 'lg'

export type GlassButtonProps = ComponentProps<'button'> & {
  size?: GlassButtonSize
  /** Style the single child element (such as a Link) instead of a button. */
  asChild?: boolean
}

const sizes: Record<GlassButtonSize, string> = {
  sm: 'h-8 gap-2 px-3 text-xs [&_svg]:size-4',
  md: 'h-10 gap-2 px-4 text-sm [&_svg]:size-4',
  lg: 'h-12 gap-2 px-4 sm:px-6 text-base [&_svg]:size-5',
}

export function GlassButton({ size = 'md', asChild = false, className = '', type = 'button', ...rest }: GlassButtonProps) {
  const classes = `glass-button press inline-flex shrink-0 cursor-pointer select-none items-center justify-center whitespace-nowrap rounded-full font-semibold outline-none hover:border-leaf focus-visible:ring-2 focus-visible:ring-leaf focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${sizes[size]} ${className}`
  return asChild
    ? <Slot.Root className={classes} {...rest} />
    : <button type={type} className={classes} {...rest} />
}
