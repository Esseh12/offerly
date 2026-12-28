import { createContext, useContext } from 'react'
import type { ApplicationInput } from './types'

export interface UIState {
  /** Open the "new application" dialog, optionally prefilled (e.g. a status from a board column). */
  openNew: (prefill?: Partial<ApplicationInput>) => void
  /** Open an application's detail panel. Its id is kept in the URL (?app=12) so it can be linked. */
  openApp: (id: number) => void
  openPalette: () => void
}

export const UIContext = createContext<UIState | null>(null)

export function useUI() {
  const ctx = useContext(UIContext)
  if (!ctx) throw new Error('useUI must be used inside the app shell')
  return ctx
}
