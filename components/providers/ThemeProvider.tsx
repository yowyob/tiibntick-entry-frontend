'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { THEME_KEY, type ResolvedTheme, type ThemePreference } from '@/lib/theme'

type Ctx = { preference: ThemePreference; resolved: ResolvedTheme; setPreference: (p: ThemePreference) => void }
const ThemeContext = createContext<Ctx>({ preference: 'system', resolved: 'light', setPreference: () => {} })

function readPreference(): ThemePreference {
  try {
    const v = localStorage.getItem(THEME_KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

function apply(p: ThemePreference) {
  const dark = p === 'dark' || (p === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)
  const el = document.documentElement
  // Pas de transition globale : on coupe les animations le temps du basculement pour éviter un défilé de couleurs.
  el.classList.add('theme-switching')
  el.classList.toggle('dark', dark)
  el.style.colorScheme = dark ? 'dark' : 'light'
  window.setTimeout(() => el.classList.remove('theme-switching'), 60)
}

// La source de vérité est la classe de <html> : le script du <head> l'a déjà posée avant l'hydratation.
function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb)
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => obs.disconnect()
}
const snapshot = (): ResolvedTheme => (document.documentElement.classList.contains('dark') ? 'dark' : 'light')

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPref] = useState<ThemePreference>('system')
  const resolved = useSyncExternalStore(subscribe, snapshot, () => 'light' as ResolvedTheme)

  useEffect(() => setPref(readPreference()), [])
  // Suit le système tant que l'utilisateur n'a pas choisi.
  useEffect(() => {
    if (preference !== 'system') return
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const on = () => apply('system')
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [preference])
  // Reste synchronisé entre onglets.
  useEffect(() => {
    const on = (e: StorageEvent) => {
      if (e.key !== THEME_KEY) return
      const p = readPreference()
      setPref(p)
      apply(p)
    }
    window.addEventListener('storage', on)
    return () => window.removeEventListener('storage', on)
  }, [])

  const setPreference = useCallback((p: ThemePreference) => {
    setPref(p)
    try {
      if (p === 'system') localStorage.removeItem(THEME_KEY)
      else localStorage.setItem(THEME_KEY, p)
    } catch {}
    apply(p)
  }, [])

  const value = useMemo(() => ({ preference, resolved, setPreference }), [preference, resolved, setPreference])
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export const useTheme = () => useContext(ThemeContext)
