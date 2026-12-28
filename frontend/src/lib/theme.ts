import { useEffect, useState } from 'react'

export type ThemePref = 'system' | 'light' | 'dark'
const KEY = 'offerly-theme'

function apply(pref: ThemePref) {
  const root = document.documentElement
  if (pref === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', pref)
}

export function initTheme() {
  apply((localStorage.getItem(KEY) as ThemePref | null) ?? 'system')
}

export function useTheme() {
  const [pref, setPref] = useState<ThemePref>(() => (localStorage.getItem(KEY) as ThemePref | null) ?? 'system')
  useEffect(() => {
    apply(pref)
    localStorage.setItem(KEY, pref)
  }, [pref])
  return [pref, setPref] as const
}
