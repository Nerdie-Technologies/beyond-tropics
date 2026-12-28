'use client'

import { createContext, useContext, type ReactNode } from 'react'

export type GlassSurface = 'liquid' | 'frosted' | 'hybrid'

export const DEFAULT_SURFACE: GlassSurface = 'hybrid'

const SurfaceContext = createContext<GlassSurface | null>(null)

export function GlassSurfaceProvider({ surface, children }: { surface: GlassSurface; children?: ReactNode }) {
  return <SurfaceContext.Provider value={surface}>{children}</SurfaceContext.Provider>
}

export function useGlassSurface(own?: GlassSurface, otherwise: GlassSurface = DEFAULT_SURFACE): GlassSurface {
  const around = useContext(SurfaceContext)
  return own ?? around ?? otherwise
}
